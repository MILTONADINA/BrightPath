//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_claim_text_block_dto.g.dart';

/// CohortProfilesClaimTextBlockDto
///
/// Properties:
/// * [surface]
/// * [text] - Public text to check
@BuiltValue()
abstract class CohortProfilesClaimTextBlockDto
    implements
        Built<
          CohortProfilesClaimTextBlockDto,
          CohortProfilesClaimTextBlockDtoBuilder
        > {
  @BuiltValueField(wireName: r'surface')
  CohortProfilesClaimTextBlockDtoSurfaceEnum get surface;
  // enum surfaceEnum {  marketing,  pricing,  privacy,  terms,  in_product,  };

  /// Public text to check
  @BuiltValueField(wireName: r'text')
  String get text;

  CohortProfilesClaimTextBlockDto._();

  factory CohortProfilesClaimTextBlockDto([
    void updates(CohortProfilesClaimTextBlockDtoBuilder b),
  ]) = _$CohortProfilesClaimTextBlockDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesClaimTextBlockDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesClaimTextBlockDto> get serializer =>
      _$CohortProfilesClaimTextBlockDtoSerializer();
}

class _$CohortProfilesClaimTextBlockDtoSerializer
    implements PrimitiveSerializer<CohortProfilesClaimTextBlockDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesClaimTextBlockDto,
    _$CohortProfilesClaimTextBlockDto,
  ];

  @override
  final String wireName = r'CohortProfilesClaimTextBlockDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesClaimTextBlockDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'surface';
    yield serializers.serialize(
      object.surface,
      specifiedType: const FullType(CohortProfilesClaimTextBlockDtoSurfaceEnum),
    );
    yield r'text';
    yield serializers.serialize(
      object.text,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesClaimTextBlockDto object, {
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
    required CohortProfilesClaimTextBlockDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'surface':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesClaimTextBlockDtoSurfaceEnum,
                    ),
                  )
                  as CohortProfilesClaimTextBlockDtoSurfaceEnum;
          result.surface = valueDes;
          break;
        case r'text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.text = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesClaimTextBlockDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesClaimTextBlockDtoBuilder();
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

class CohortProfilesClaimTextBlockDtoSurfaceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'marketing')
  static const CohortProfilesClaimTextBlockDtoSurfaceEnum marketing =
      _$cohortProfilesClaimTextBlockDtoSurfaceEnum_marketing;
  @BuiltValueEnumConst(wireName: r'pricing')
  static const CohortProfilesClaimTextBlockDtoSurfaceEnum pricing =
      _$cohortProfilesClaimTextBlockDtoSurfaceEnum_pricing;
  @BuiltValueEnumConst(wireName: r'privacy')
  static const CohortProfilesClaimTextBlockDtoSurfaceEnum privacy =
      _$cohortProfilesClaimTextBlockDtoSurfaceEnum_privacy;
  @BuiltValueEnumConst(wireName: r'terms')
  static const CohortProfilesClaimTextBlockDtoSurfaceEnum terms =
      _$cohortProfilesClaimTextBlockDtoSurfaceEnum_terms;
  @BuiltValueEnumConst(wireName: r'in_product')
  static const CohortProfilesClaimTextBlockDtoSurfaceEnum inProduct =
      _$cohortProfilesClaimTextBlockDtoSurfaceEnum_inProduct;

  static Serializer<CohortProfilesClaimTextBlockDtoSurfaceEnum>
  get serializer => _$cohortProfilesClaimTextBlockDtoSurfaceEnumSerializer;

  const CohortProfilesClaimTextBlockDtoSurfaceEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesClaimTextBlockDtoSurfaceEnum> get values =>
      _$cohortProfilesClaimTextBlockDtoSurfaceEnumValues;
  static CohortProfilesClaimTextBlockDtoSurfaceEnum valueOf(String name) =>
      _$cohortProfilesClaimTextBlockDtoSurfaceEnumValueOf(name);
}
