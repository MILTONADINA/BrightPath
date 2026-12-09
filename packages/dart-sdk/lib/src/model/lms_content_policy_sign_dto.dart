//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_content_policy_sign_dto.g.dart';

/// LmsContentPolicySignDto
///
/// Properties:
/// * [organizationId]
/// * [baseVersion] - Policy version the caller last saw (0 when the school has none). A stale value answers 409.
/// * [intentId] - Client intent id: a retry with the same id returns the original outcome.
/// * [categories] - Closed list of approved material categories (inert text).
/// * [locales] - Approved description language tags (BCP 47, e.g. en, sw, fr-CM).
/// * [descriptionMinChars]
/// * [descriptionMaxChars]
/// * [reviewSeparationRequired] - Whether a reviewer other than the author must review drafts.
@BuiltValue()
abstract class LmsContentPolicySignDto
    implements Built<LmsContentPolicySignDto, LmsContentPolicySignDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Policy version the caller last saw (0 when the school has none). A stale value answers 409.
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Client intent id: a retry with the same id returns the original outcome.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Closed list of approved material categories (inert text).
  @BuiltValueField(wireName: r'categories')
  BuiltList<String> get categories;

  /// Approved description language tags (BCP 47, e.g. en, sw, fr-CM).
  @BuiltValueField(wireName: r'locales')
  BuiltList<String> get locales;

  @BuiltValueField(wireName: r'description_min_chars')
  num get descriptionMinChars;

  @BuiltValueField(wireName: r'description_max_chars')
  num get descriptionMaxChars;

  /// Whether a reviewer other than the author must review drafts.
  @BuiltValueField(wireName: r'review_separation_required')
  bool get reviewSeparationRequired;

  LmsContentPolicySignDto._();

  factory LmsContentPolicySignDto([
    void updates(LmsContentPolicySignDtoBuilder b),
  ]) = _$LmsContentPolicySignDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsContentPolicySignDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsContentPolicySignDto> get serializer =>
      _$LmsContentPolicySignDtoSerializer();
}

class _$LmsContentPolicySignDtoSerializer
    implements PrimitiveSerializer<LmsContentPolicySignDto> {
  @override
  final Iterable<Type> types = const [
    LmsContentPolicySignDto,
    _$LmsContentPolicySignDto,
  ];

  @override
  final String wireName = r'LmsContentPolicySignDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsContentPolicySignDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'categories';
    yield serializers.serialize(
      object.categories,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'locales';
    yield serializers.serialize(
      object.locales,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'description_min_chars';
    yield serializers.serialize(
      object.descriptionMinChars,
      specifiedType: const FullType(num),
    );
    yield r'description_max_chars';
    yield serializers.serialize(
      object.descriptionMaxChars,
      specifiedType: const FullType(num),
    );
    yield r'review_separation_required';
    yield serializers.serialize(
      object.reviewSeparationRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsContentPolicySignDto object, {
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
    required LmsContentPolicySignDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'categories':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.categories.replace(valueDes);
          break;
        case r'locales':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.locales.replace(valueDes);
          break;
        case r'description_min_chars':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.descriptionMinChars = valueDes;
          break;
        case r'description_max_chars':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.descriptionMaxChars = valueDes;
          break;
        case r'review_separation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reviewSeparationRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsContentPolicySignDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsContentPolicySignDtoBuilder();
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
