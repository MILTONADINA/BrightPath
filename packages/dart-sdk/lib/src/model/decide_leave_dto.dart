//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'decide_leave_dto.g.dart';

/// DecideLeaveDto
///
/// Properties:
/// * [decision]
/// * [reason] - Required when decision is REJECT
@BuiltValue()
abstract class DecideLeaveDto
    implements Built<DecideLeaveDto, DecideLeaveDtoBuilder> {
  @BuiltValueField(wireName: r'decision')
  DecideLeaveDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVE,  REJECT,  };

  /// Required when decision is REJECT
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  DecideLeaveDto._();

  factory DecideLeaveDto([void updates(DecideLeaveDtoBuilder b)]) =
      _$DecideLeaveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DecideLeaveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DecideLeaveDto> get serializer =>
      _$DecideLeaveDtoSerializer();
}

class _$DecideLeaveDtoSerializer
    implements PrimitiveSerializer<DecideLeaveDto> {
  @override
  final Iterable<Type> types = const [DecideLeaveDto, _$DecideLeaveDto];

  @override
  final String wireName = r'DecideLeaveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DecideLeaveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(DecideLeaveDtoDecisionEnum),
    );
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
    DecideLeaveDto object, {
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
    required DecideLeaveDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DecideLeaveDtoDecisionEnum),
          ) as DecideLeaveDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  DecideLeaveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DecideLeaveDtoBuilder();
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

class DecideLeaveDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const DecideLeaveDtoDecisionEnum APPROVE =
      _$decideLeaveDtoDecisionEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const DecideLeaveDtoDecisionEnum REJECT =
      _$decideLeaveDtoDecisionEnum_REJECT;

  static Serializer<DecideLeaveDtoDecisionEnum> get serializer =>
      _$decideLeaveDtoDecisionEnumSerializer;

  const DecideLeaveDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<DecideLeaveDtoDecisionEnum> get values =>
      _$decideLeaveDtoDecisionEnumValues;
  static DecideLeaveDtoDecisionEnum valueOf(String name) =>
      _$decideLeaveDtoDecisionEnumValueOf(name);
}
