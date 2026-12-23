//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/evidence_hold_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evidence_hold_publication_dto.g.dart';

/// EvidenceHoldPublicationDto
///
/// Properties:
/// * [id]
/// * [recordKey]
/// * [version]
/// * [draftedBy]
/// * [draftedAt]
/// * [publishedBy]
/// * [publishedAt]
/// * [content]
/// * [bytesUnverified] - Present and true when the hold stands on bytes nothing confirmed
@BuiltValue()
abstract class EvidenceHoldPublicationDto
    implements
        Built<EvidenceHoldPublicationDto, EvidenceHoldPublicationDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'recordKey')
  String get recordKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'draftedBy')
  String get draftedBy;

  @BuiltValueField(wireName: r'draftedAt')
  DateTime get draftedAt;

  @BuiltValueField(wireName: r'publishedBy')
  String? get publishedBy;

  @BuiltValueField(wireName: r'publishedAt')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'content')
  EvidenceHoldContentDto get content;

  /// Present and true when the hold stands on bytes nothing confirmed
  @BuiltValueField(wireName: r'bytesUnverified')
  bool? get bytesUnverified;

  EvidenceHoldPublicationDto._();

  factory EvidenceHoldPublicationDto(
          [void updates(EvidenceHoldPublicationDtoBuilder b)]) =
      _$EvidenceHoldPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvidenceHoldPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvidenceHoldPublicationDto> get serializer =>
      _$EvidenceHoldPublicationDtoSerializer();
}

class _$EvidenceHoldPublicationDtoSerializer
    implements PrimitiveSerializer<EvidenceHoldPublicationDto> {
  @override
  final Iterable<Type> types = const [
    EvidenceHoldPublicationDto,
    _$EvidenceHoldPublicationDto
  ];

  @override
  final String wireName = r'EvidenceHoldPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvidenceHoldPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'recordKey';
    yield serializers.serialize(
      object.recordKey,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'draftedBy';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'draftedAt';
    yield serializers.serialize(
      object.draftedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'publishedBy';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'publishedAt';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(EvidenceHoldContentDto),
    );
    if (object.bytesUnverified != null) {
      yield r'bytesUnverified';
      yield serializers.serialize(
        object.bytesUnverified,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EvidenceHoldPublicationDto object, {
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
    required EvidenceHoldPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'recordKey':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordKey = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'draftedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'draftedAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.draftedAt = valueDes;
          break;
        case r'publishedBy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'publishedAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EvidenceHoldContentDto),
          ) as EvidenceHoldContentDto;
          result.content.replace(valueDes);
          break;
        case r'bytesUnverified':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.bytesUnverified = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EvidenceHoldPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvidenceHoldPublicationDtoBuilder();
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
