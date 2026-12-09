//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature90_activation_case_recovery_dto.g.dart';

/// Feature90ActivationCaseRecoveryDto
///
/// Properties:
/// * [operator_]
/// * [user]
@BuiltValue()
abstract class Feature90ActivationCaseRecoveryDto
    implements
        Built<
          Feature90ActivationCaseRecoveryDto,
          Feature90ActivationCaseRecoveryDtoBuilder
        > {
  @BuiltValueField(wireName: r'operator')
  String get operator_;

  @BuiltValueField(wireName: r'user')
  String get user;

  Feature90ActivationCaseRecoveryDto._();

  factory Feature90ActivationCaseRecoveryDto([
    void updates(Feature90ActivationCaseRecoveryDtoBuilder b),
  ]) = _$Feature90ActivationCaseRecoveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature90ActivationCaseRecoveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature90ActivationCaseRecoveryDto> get serializer =>
      _$Feature90ActivationCaseRecoveryDtoSerializer();
}

class _$Feature90ActivationCaseRecoveryDtoSerializer
    implements PrimitiveSerializer<Feature90ActivationCaseRecoveryDto> {
  @override
  final Iterable<Type> types = const [
    Feature90ActivationCaseRecoveryDto,
    _$Feature90ActivationCaseRecoveryDto,
  ];

  @override
  final String wireName = r'Feature90ActivationCaseRecoveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature90ActivationCaseRecoveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operator';
    yield serializers.serialize(
      object.operator_,
      specifiedType: const FullType(String),
    );
    yield r'user';
    yield serializers.serialize(
      object.user,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature90ActivationCaseRecoveryDto object, {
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
    required Feature90ActivationCaseRecoveryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operator_ = valueDes;
          break;
        case r'user':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.user = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature90ActivationCaseRecoveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature90ActivationCaseRecoveryDtoBuilder();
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
