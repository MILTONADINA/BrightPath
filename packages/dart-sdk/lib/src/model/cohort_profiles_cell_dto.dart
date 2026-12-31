//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_cell_dto.g.dart';

/// CohortProfilesCellDto
///
/// Properties:
/// * [dimension]
/// * [subject]
/// * [label]
/// * [status]
/// * [evidenceRef] - Required for an EVIDENCED cell
/// * [owner]
@BuiltValue()
abstract class CohortProfilesCellDto
    implements Built<CohortProfilesCellDto, CohortProfilesCellDtoBuilder> {
  @BuiltValueField(wireName: r'dimension')
  CohortProfilesCellDtoDimensionEnum get dimension;
  // enum dimensionEnum {  country,  institution,  locale,  device,  identity,  provider,  journey,  data_owner,  };

  @BuiltValueField(wireName: r'subject')
  String get subject;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'status')
  CohortProfilesCellDtoStatusEnum get status;
  // enum statusEnum {  EVIDENCED,  UNAVAILABLE,  PLANNED,  };

  /// Required for an EVIDENCED cell
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  @BuiltValueField(wireName: r'owner')
  String? get owner;

  CohortProfilesCellDto._();

  factory CohortProfilesCellDto(
      [void updates(CohortProfilesCellDtoBuilder b)]) = _$CohortProfilesCellDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesCellDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesCellDto> get serializer =>
      _$CohortProfilesCellDtoSerializer();
}

class _$CohortProfilesCellDtoSerializer
    implements PrimitiveSerializer<CohortProfilesCellDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesCellDto,
    _$CohortProfilesCellDto
  ];

  @override
  final String wireName = r'CohortProfilesCellDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesCellDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dimension';
    yield serializers.serialize(
      object.dimension,
      specifiedType: const FullType(CohortProfilesCellDtoDimensionEnum),
    );
    yield r'subject';
    yield serializers.serialize(
      object.subject,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CohortProfilesCellDtoStatusEnum),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.owner != null) {
      yield r'owner';
      yield serializers.serialize(
        object.owner,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesCellDto object, {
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
    required CohortProfilesCellDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dimension':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CohortProfilesCellDtoDimensionEnum),
          ) as CohortProfilesCellDtoDimensionEnum;
          result.dimension = valueDes;
          break;
        case r'subject':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subject = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CohortProfilesCellDtoStatusEnum),
          ) as CohortProfilesCellDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'owner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.owner = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesCellDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesCellDtoBuilder();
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

class CohortProfilesCellDtoDimensionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'country')
  static const CohortProfilesCellDtoDimensionEnum country =
      _$cohortProfilesCellDtoDimensionEnum_country;
  @BuiltValueEnumConst(wireName: r'institution')
  static const CohortProfilesCellDtoDimensionEnum institution =
      _$cohortProfilesCellDtoDimensionEnum_institution;
  @BuiltValueEnumConst(wireName: r'locale')
  static const CohortProfilesCellDtoDimensionEnum locale =
      _$cohortProfilesCellDtoDimensionEnum_locale;
  @BuiltValueEnumConst(wireName: r'device')
  static const CohortProfilesCellDtoDimensionEnum device =
      _$cohortProfilesCellDtoDimensionEnum_device;
  @BuiltValueEnumConst(wireName: r'identity')
  static const CohortProfilesCellDtoDimensionEnum identity =
      _$cohortProfilesCellDtoDimensionEnum_identity;
  @BuiltValueEnumConst(wireName: r'provider')
  static const CohortProfilesCellDtoDimensionEnum provider =
      _$cohortProfilesCellDtoDimensionEnum_provider;
  @BuiltValueEnumConst(wireName: r'journey')
  static const CohortProfilesCellDtoDimensionEnum journey =
      _$cohortProfilesCellDtoDimensionEnum_journey;
  @BuiltValueEnumConst(wireName: r'data_owner')
  static const CohortProfilesCellDtoDimensionEnum dataOwner =
      _$cohortProfilesCellDtoDimensionEnum_dataOwner;

  static Serializer<CohortProfilesCellDtoDimensionEnum> get serializer =>
      _$cohortProfilesCellDtoDimensionEnumSerializer;

  const CohortProfilesCellDtoDimensionEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesCellDtoDimensionEnum> get values =>
      _$cohortProfilesCellDtoDimensionEnumValues;
  static CohortProfilesCellDtoDimensionEnum valueOf(String name) =>
      _$cohortProfilesCellDtoDimensionEnumValueOf(name);
}

class CohortProfilesCellDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EVIDENCED')
  static const CohortProfilesCellDtoStatusEnum EVIDENCED =
      _$cohortProfilesCellDtoStatusEnum_EVIDENCED;
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const CohortProfilesCellDtoStatusEnum UNAVAILABLE =
      _$cohortProfilesCellDtoStatusEnum_UNAVAILABLE;
  @BuiltValueEnumConst(wireName: r'PLANNED')
  static const CohortProfilesCellDtoStatusEnum PLANNED =
      _$cohortProfilesCellDtoStatusEnum_PLANNED;

  static Serializer<CohortProfilesCellDtoStatusEnum> get serializer =>
      _$cohortProfilesCellDtoStatusEnumSerializer;

  const CohortProfilesCellDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesCellDtoStatusEnum> get values =>
      _$cohortProfilesCellDtoStatusEnumValues;
  static CohortProfilesCellDtoStatusEnum valueOf(String name) =>
      _$cohortProfilesCellDtoStatusEnumValueOf(name);
}
