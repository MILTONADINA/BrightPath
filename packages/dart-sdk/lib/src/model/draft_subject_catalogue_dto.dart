//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_subject_catalogue_dto.g.dart';

/// DraftSubjectCatalogueDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [subjectCode]
/// * [isCore]
/// * [baseVersion] - Published version this draft replaces (0 when none).
/// * [reason]
@BuiltValue()
abstract class DraftSubjectCatalogueDto
    implements
        Built<DraftSubjectCatalogueDto, DraftSubjectCatalogueDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_code')
  String get subjectCode;

  @BuiltValueField(wireName: r'is_core')
  bool get isCore;

  /// Published version this draft replaces (0 when none).
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  DraftSubjectCatalogueDto._();

  factory DraftSubjectCatalogueDto(
          [void updates(DraftSubjectCatalogueDtoBuilder b)]) =
      _$DraftSubjectCatalogueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftSubjectCatalogueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftSubjectCatalogueDto> get serializer =>
      _$DraftSubjectCatalogueDtoSerializer();
}

class _$DraftSubjectCatalogueDtoSerializer
    implements PrimitiveSerializer<DraftSubjectCatalogueDto> {
  @override
  final Iterable<Type> types = const [
    DraftSubjectCatalogueDto,
    _$DraftSubjectCatalogueDto
  ];

  @override
  final String wireName = r'DraftSubjectCatalogueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftSubjectCatalogueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_code';
    yield serializers.serialize(
      object.subjectCode,
      specifiedType: const FullType(String),
    );
    yield r'is_core';
    yield serializers.serialize(
      object.isCore,
      specifiedType: const FullType(bool),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftSubjectCatalogueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DraftSubjectCatalogueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'subject_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectCode = valueDes;
          break;
        case r'is_core':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isCore = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftSubjectCatalogueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftSubjectCatalogueDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
