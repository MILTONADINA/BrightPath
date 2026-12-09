//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_exam_mode_dto.g.dart';

/// SetExamModeDto
///
/// Properties:
/// * [examMode] - Examination mode
/// * [decision] - Activation decision for this mode only
/// * [authorityRef] - Approval authority reference (policy or minute id)
/// * [reason] - Reason for the decision
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class SetExamModeDto
    implements Built<SetExamModeDto, SetExamModeDtoBuilder> {
  /// Examination mode
  @BuiltValueField(wireName: r'exam_mode')
  SetExamModeDtoExamModeEnum get examMode;
  // enum examModeEnum {  written,  practical,  oral,  competency,  external,  digital,  take_home,  };

  /// Activation decision for this mode only
  @BuiltValueField(wireName: r'decision')
  SetExamModeDtoDecisionEnum get decision;
  // enum decisionEnum {  approve,  withdraw,  };

  /// Approval authority reference (policy or minute id)
  @BuiltValueField(wireName: r'authority_ref')
  String get authorityRef;

  /// Reason for the decision
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SetExamModeDto._();

  factory SetExamModeDto([void updates(SetExamModeDtoBuilder b)]) =
      _$SetExamModeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetExamModeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetExamModeDto> get serializer =>
      _$SetExamModeDtoSerializer();
}

class _$SetExamModeDtoSerializer
    implements PrimitiveSerializer<SetExamModeDto> {
  @override
  final Iterable<Type> types = const [SetExamModeDto, _$SetExamModeDto];

  @override
  final String wireName = r'SetExamModeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetExamModeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_mode';
    yield serializers.serialize(
      object.examMode,
      specifiedType: const FullType(SetExamModeDtoExamModeEnum),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(SetExamModeDtoDecisionEnum),
    );
    yield r'authority_ref';
    yield serializers.serialize(
      object.authorityRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SetExamModeDto object, {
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
    required SetExamModeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SetExamModeDtoExamModeEnum),
                  )
                  as SetExamModeDtoExamModeEnum;
          result.examMode = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SetExamModeDtoDecisionEnum),
                  )
                  as SetExamModeDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'authority_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityRef = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetExamModeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetExamModeDtoBuilder();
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

class SetExamModeDtoExamModeEnum extends EnumClass {
  /// Examination mode
  @BuiltValueEnumConst(wireName: r'written')
  static const SetExamModeDtoExamModeEnum written =
      _$setExamModeDtoExamModeEnum_written;

  /// Examination mode
  @BuiltValueEnumConst(wireName: r'practical')
  static const SetExamModeDtoExamModeEnum practical =
      _$setExamModeDtoExamModeEnum_practical;

  /// Examination mode
  @BuiltValueEnumConst(wireName: r'oral')
  static const SetExamModeDtoExamModeEnum oral =
      _$setExamModeDtoExamModeEnum_oral;

  /// Examination mode
  @BuiltValueEnumConst(wireName: r'competency')
  static const SetExamModeDtoExamModeEnum competency =
      _$setExamModeDtoExamModeEnum_competency;

  /// Examination mode
  @BuiltValueEnumConst(wireName: r'external')
  static const SetExamModeDtoExamModeEnum external_ =
      _$setExamModeDtoExamModeEnum_external_;

  /// Examination mode
  @BuiltValueEnumConst(wireName: r'digital')
  static const SetExamModeDtoExamModeEnum digital =
      _$setExamModeDtoExamModeEnum_digital;

  /// Examination mode
  @BuiltValueEnumConst(wireName: r'take_home')
  static const SetExamModeDtoExamModeEnum takeHome =
      _$setExamModeDtoExamModeEnum_takeHome;

  static Serializer<SetExamModeDtoExamModeEnum> get serializer =>
      _$setExamModeDtoExamModeEnumSerializer;

  const SetExamModeDtoExamModeEnum._(String name) : super(name);

  static BuiltSet<SetExamModeDtoExamModeEnum> get values =>
      _$setExamModeDtoExamModeEnumValues;
  static SetExamModeDtoExamModeEnum valueOf(String name) =>
      _$setExamModeDtoExamModeEnumValueOf(name);
}

class SetExamModeDtoDecisionEnum extends EnumClass {
  /// Activation decision for this mode only
  @BuiltValueEnumConst(wireName: r'approve')
  static const SetExamModeDtoDecisionEnum approve =
      _$setExamModeDtoDecisionEnum_approve;

  /// Activation decision for this mode only
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const SetExamModeDtoDecisionEnum withdraw =
      _$setExamModeDtoDecisionEnum_withdraw;

  static Serializer<SetExamModeDtoDecisionEnum> get serializer =>
      _$setExamModeDtoDecisionEnumSerializer;

  const SetExamModeDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<SetExamModeDtoDecisionEnum> get values =>
      _$setExamModeDtoDecisionEnumValues;
  static SetExamModeDtoDecisionEnum valueOf(String name) =>
      _$setExamModeDtoDecisionEnumValueOf(name);
}
