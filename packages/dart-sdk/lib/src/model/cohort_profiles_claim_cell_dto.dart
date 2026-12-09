//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_claim_cell_dto.g.dart';

/// CohortProfilesClaimCellDto
///
/// Properties:
/// * [dimension]
/// * [subject]
/// * [label]
/// * [status]
@BuiltValue()
abstract class CohortProfilesClaimCellDto
    implements
        Built<CohortProfilesClaimCellDto, CohortProfilesClaimCellDtoBuilder> {
  @BuiltValueField(wireName: r'dimension')
  String get dimension;

  @BuiltValueField(wireName: r'subject')
  String get subject;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'status')
  CohortProfilesClaimCellDtoStatusEnum get status;
  // enum statusEnum {  EVIDENCED,  UNAVAILABLE,  };

  CohortProfilesClaimCellDto._();

  factory CohortProfilesClaimCellDto([
    void updates(CohortProfilesClaimCellDtoBuilder b),
  ]) = _$CohortProfilesClaimCellDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesClaimCellDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesClaimCellDto> get serializer =>
      _$CohortProfilesClaimCellDtoSerializer();
}

class _$CohortProfilesClaimCellDtoSerializer
    implements PrimitiveSerializer<CohortProfilesClaimCellDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesClaimCellDto,
    _$CohortProfilesClaimCellDto,
  ];

  @override
  final String wireName = r'CohortProfilesClaimCellDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesClaimCellDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'dimension';
    yield serializers.serialize(
      object.dimension,
      specifiedType: const FullType(String),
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
      specifiedType: const FullType(CohortProfilesClaimCellDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesClaimCellDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CohortProfilesClaimCellDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'dimension':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dimension = valueDes;
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesClaimCellDtoStatusEnum,
                    ),
                  )
                  as CohortProfilesClaimCellDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesClaimCellDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesClaimCellDtoBuilder();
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

class CohortProfilesClaimCellDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EVIDENCED')
  static const CohortProfilesClaimCellDtoStatusEnum EVIDENCED =
      _$cohortProfilesClaimCellDtoStatusEnum_EVIDENCED;
  @BuiltValueEnumConst(wireName: r'UNAVAILABLE')
  static const CohortProfilesClaimCellDtoStatusEnum UNAVAILABLE =
      _$cohortProfilesClaimCellDtoStatusEnum_UNAVAILABLE;

  static Serializer<CohortProfilesClaimCellDtoStatusEnum> get serializer =>
      _$cohortProfilesClaimCellDtoStatusEnumSerializer;

  const CohortProfilesClaimCellDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesClaimCellDtoStatusEnum> get values =>
      _$cohortProfilesClaimCellDtoStatusEnumValues;
  static CohortProfilesClaimCellDtoStatusEnum valueOf(String name) =>
      _$cohortProfilesClaimCellDtoStatusEnumValueOf(name);
}
