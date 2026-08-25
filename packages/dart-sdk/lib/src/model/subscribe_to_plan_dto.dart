//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subscribe_to_plan_dto.g.dart';

/// SubscribeToPlanDto
///
/// Properties:
/// * [planId] - Plan identifier
/// * [startTrial] - Whether to start a trial period
@BuiltValue()
abstract class SubscribeToPlanDto
    implements Built<SubscribeToPlanDto, SubscribeToPlanDtoBuilder> {
  /// Plan identifier
  @BuiltValueField(wireName: r'planId')
  String get planId;

  /// Whether to start a trial period
  @BuiltValueField(wireName: r'startTrial')
  bool? get startTrial;

  SubscribeToPlanDto._();

  factory SubscribeToPlanDto([void updates(SubscribeToPlanDtoBuilder b)]) =
      _$SubscribeToPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubscribeToPlanDtoBuilder b) => b..startTrial = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubscribeToPlanDto> get serializer =>
      _$SubscribeToPlanDtoSerializer();
}

class _$SubscribeToPlanDtoSerializer
    implements PrimitiveSerializer<SubscribeToPlanDto> {
  @override
  final Iterable<Type> types = const [SubscribeToPlanDto, _$SubscribeToPlanDto];

  @override
  final String wireName = r'SubscribeToPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubscribeToPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'planId';
    yield serializers.serialize(
      object.planId,
      specifiedType: const FullType(String),
    );
    if (object.startTrial != null) {
      yield r'startTrial';
      yield serializers.serialize(
        object.startTrial,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SubscribeToPlanDto object, {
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
    required SubscribeToPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'planId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.planId = valueDes;
          break;
        case r'startTrial':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.startTrial = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubscribeToPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubscribeToPlanDtoBuilder();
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
