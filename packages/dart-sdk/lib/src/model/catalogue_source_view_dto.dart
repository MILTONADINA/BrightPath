//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/catalogue_decision_view_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'catalogue_source_view_dto.g.dart';

/// CatalogueSourceViewDto
///
/// Properties:
/// * [sourceRef]
/// * [sourceVersion]
/// * [publicationVersion]
/// * [authorId]
/// * [provenanceRef]
/// * [reason]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [supersedesId]
/// * [projection]
/// * [decision]
@BuiltValue()
abstract class CatalogueSourceViewDto
    implements Built<CatalogueSourceViewDto, CatalogueSourceViewDtoBuilder> {
  @BuiltValueField(wireName: r'sourceRef')
  String get sourceRef;

  @BuiltValueField(wireName: r'sourceVersion')
  num get sourceVersion;

  @BuiltValueField(wireName: r'publicationVersion')
  num get publicationVersion;

  @BuiltValueField(wireName: r'authorId')
  String get authorId;

  @BuiltValueField(wireName: r'provenanceRef')
  String get provenanceRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'supersedesId')
  String? get supersedesId;

  @BuiltValueField(wireName: r'projection')
  BuiltMap<String, JsonObject?> get projection;

  @BuiltValueField(wireName: r'decision')
  CatalogueDecisionViewDto? get decision;

  CatalogueSourceViewDto._();

  factory CatalogueSourceViewDto(
          [void updates(CatalogueSourceViewDtoBuilder b)]) =
      _$CatalogueSourceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CatalogueSourceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CatalogueSourceViewDto> get serializer =>
      _$CatalogueSourceViewDtoSerializer();
}

class _$CatalogueSourceViewDtoSerializer
    implements PrimitiveSerializer<CatalogueSourceViewDto> {
  @override
  final Iterable<Type> types = const [
    CatalogueSourceViewDto,
    _$CatalogueSourceViewDto
  ];

  @override
  final String wireName = r'CatalogueSourceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CatalogueSourceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sourceRef';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'publicationVersion';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'authorId';
    yield serializers.serialize(
      object.authorId,
      specifiedType: const FullType(String),
    );
    yield r'provenanceRef';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveTo';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'supersedesId';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'projection';
    yield serializers.serialize(
      object.projection,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
    yield r'decision';
    yield object.decision == null
        ? null
        : serializers.serialize(
            object.decision,
            specifiedType: const FullType.nullable(CatalogueDecisionViewDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CatalogueSourceViewDto object, {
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
    required CatalogueSourceViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sourceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'sourceVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'publicationVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'authorId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authorId = valueDes;
          break;
        case r'provenanceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'supersedesId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'projection':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.projection.replace(valueDes);
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(CatalogueDecisionViewDto),
          ) as CatalogueDecisionViewDto?;
          if (valueDes == null) continue;
          result.decision.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CatalogueSourceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CatalogueSourceViewDtoBuilder();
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
