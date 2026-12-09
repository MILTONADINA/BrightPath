//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_collection_intent_view_dto.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_term_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_renewal_result_dto.g.dart';

/// SaasLifecycleRenewalResultDto
///
/// Properties:
/// * [term]
/// * [collectionIntent]
/// * [converged] - True when an existing pair was returned
@BuiltValue()
abstract class SaasLifecycleRenewalResultDto
    implements
        Built<
          SaasLifecycleRenewalResultDto,
          SaasLifecycleRenewalResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'term')
  SaasLifecycleTermViewDto get term;

  @BuiltValueField(wireName: r'collection_intent')
  SaasLifecycleCollectionIntentViewDto get collectionIntent;

  /// True when an existing pair was returned
  @BuiltValueField(wireName: r'converged')
  bool get converged;

  SaasLifecycleRenewalResultDto._();

  factory SaasLifecycleRenewalResultDto([
    void updates(SaasLifecycleRenewalResultDtoBuilder b),
  ]) = _$SaasLifecycleRenewalResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleRenewalResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleRenewalResultDto> get serializer =>
      _$SaasLifecycleRenewalResultDtoSerializer();
}

class _$SaasLifecycleRenewalResultDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleRenewalResultDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleRenewalResultDto,
    _$SaasLifecycleRenewalResultDto,
  ];

  @override
  final String wireName = r'SaasLifecycleRenewalResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleRenewalResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'term';
    yield serializers.serialize(
      object.term,
      specifiedType: const FullType(SaasLifecycleTermViewDto),
    );
    yield r'collection_intent';
    yield serializers.serialize(
      object.collectionIntent,
      specifiedType: const FullType(SaasLifecycleCollectionIntentViewDto),
    );
    yield r'converged';
    yield serializers.serialize(
      object.converged,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleRenewalResultDto object, {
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
    required SaasLifecycleRenewalResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'term':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SaasLifecycleTermViewDto),
                  )
                  as SaasLifecycleTermViewDto;
          result.term.replace(valueDes);
          break;
        case r'collection_intent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SaasLifecycleCollectionIntentViewDto,
                    ),
                  )
                  as SaasLifecycleCollectionIntentViewDto;
          result.collectionIntent.replace(valueDes);
          break;
        case r'converged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.converged = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleRenewalResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleRenewalResultDtoBuilder();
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
