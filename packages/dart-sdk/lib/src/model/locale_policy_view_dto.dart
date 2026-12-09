//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_jurisdiction_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_variant_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_view_dto.g.dart';

/// LocalePolicyViewDto
///
/// Properties:
/// * [organizationId]
/// * [institutionType] - Server-derived from the school record
/// * [jurisdiction]
/// * [variants]
/// * [variantsTruncated] - True when more than 100 variants exist (declared completeness)
@BuiltValue()
abstract class LocalePolicyViewDto
    implements Built<LocalePolicyViewDto, LocalePolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Server-derived from the school record
  @BuiltValueField(wireName: r'institution_type')
  String get institutionType;

  @BuiltValueField(wireName: r'jurisdiction')
  LocalePolicyJurisdictionDto get jurisdiction;

  @BuiltValueField(wireName: r'variants')
  BuiltList<LocalePolicyVariantDto> get variants;

  /// True when more than 100 variants exist (declared completeness)
  @BuiltValueField(wireName: r'variants_truncated')
  bool get variantsTruncated;

  LocalePolicyViewDto._();

  factory LocalePolicyViewDto([void updates(LocalePolicyViewDtoBuilder b)]) =
      _$LocalePolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyViewDto> get serializer =>
      _$LocalePolicyViewDtoSerializer();
}

class _$LocalePolicyViewDtoSerializer
    implements PrimitiveSerializer<LocalePolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyViewDto,
    _$LocalePolicyViewDto,
  ];

  @override
  final String wireName = r'LocalePolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(LocalePolicyJurisdictionDto),
    );
    yield r'variants';
    yield serializers.serialize(
      object.variants,
      specifiedType: const FullType(BuiltList, [
        FullType(LocalePolicyVariantDto),
      ]),
    );
    yield r'variants_truncated';
    yield serializers.serialize(
      object.variantsTruncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyViewDto object, {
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
    required LocalePolicyViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'institution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.institutionType = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LocalePolicyJurisdictionDto),
                  )
                  as LocalePolicyJurisdictionDto;
          result.jurisdiction.replace(valueDes);
          break;
        case r'variants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LocalePolicyVariantDto),
                    ]),
                  )
                  as BuiltList<LocalePolicyVariantDto>;
          result.variants.replace(valueDes);
          break;
        case r'variants_truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.variantsTruncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LocalePolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyViewDtoBuilder();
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
