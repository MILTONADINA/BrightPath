//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancel_plan_dto.g.dart';

/// CancelPlanDto
///
/// Properties:
/// * [reason] - Optional cancellation reason
@BuiltValue()
abstract class CancelPlanDto
    implements Built<CancelPlanDto, CancelPlanDtoBuilder> {
  /// Optional cancellation reason
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  CancelPlanDto._();

  factory CancelPlanDto([void updates(CancelPlanDtoBuilder b)]) =
      _$CancelPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancelPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancelPlanDto> get serializer =>
      _$CancelPlanDtoSerializer();
}

class _$CancelPlanDtoSerializer implements PrimitiveSerializer<CancelPlanDto> {
  @override
  final Iterable<Type> types = const [CancelPlanDto, _$CancelPlanDto];

  @override
  final String wireName = r'CancelPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancelPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CancelPlanDto object, {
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
    required CancelPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancelPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancelPlanDtoBuilder();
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
