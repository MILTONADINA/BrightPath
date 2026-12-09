//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_collection_intent_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_reconcile_result_dto.g.dart';

/// SaasLifecycleReconcileResultDto
///
/// Properties:
/// * [collectionIntent]
/// * [converged]
@BuiltValue()
abstract class SaasLifecycleReconcileResultDto
    implements
        Built<
          SaasLifecycleReconcileResultDto,
          SaasLifecycleReconcileResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'collection_intent')
  SaasLifecycleCollectionIntentViewDto get collectionIntent;

  @BuiltValueField(wireName: r'converged')
  bool get converged;

  SaasLifecycleReconcileResultDto._();

  factory SaasLifecycleReconcileResultDto([
    void updates(SaasLifecycleReconcileResultDtoBuilder b),
  ]) = _$SaasLifecycleReconcileResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleReconcileResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleReconcileResultDto> get serializer =>
      _$SaasLifecycleReconcileResultDtoSerializer();
}

class _$SaasLifecycleReconcileResultDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleReconcileResultDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleReconcileResultDto,
    _$SaasLifecycleReconcileResultDto,
  ];

  @override
  final String wireName = r'SaasLifecycleReconcileResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleReconcileResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    SaasLifecycleReconcileResultDto object, {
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
    required SaasLifecycleReconcileResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  SaasLifecycleReconcileResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleReconcileResultDtoBuilder();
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
