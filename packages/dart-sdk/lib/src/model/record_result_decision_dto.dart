//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_result_decision_dto.g.dart';

/// RecordResultDecisionDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [decisionKind]
/// * [reason] - Reason retained with the decision
/// * [noticeRef] - Reference to the notice issued to the learner
@BuiltValue()
abstract class RecordResultDecisionDto
    implements Built<RecordResultDecisionDto, RecordResultDecisionDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision_kind')
  RecordResultDecisionDtoDecisionKindEnum get decisionKind;
  // enum decisionKindEnum {  supplementary,  retake,  deferred,  };

  /// Reason retained with the decision
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reference to the notice issued to the learner
  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  RecordResultDecisionDto._();

  factory RecordResultDecisionDto([
    void updates(RecordResultDecisionDtoBuilder b),
  ]) = _$RecordResultDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordResultDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordResultDecisionDto> get serializer =>
      _$RecordResultDecisionDtoSerializer();
}

class _$RecordResultDecisionDtoSerializer
    implements PrimitiveSerializer<RecordResultDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordResultDecisionDto,
    _$RecordResultDecisionDto,
  ];

  @override
  final String wireName = r'RecordResultDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordResultDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision_kind';
    yield serializers.serialize(
      object.decisionKind,
      specifiedType: const FullType(RecordResultDecisionDtoDecisionKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordResultDecisionDto object, {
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
    required RecordResultDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'decision_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordResultDecisionDtoDecisionKindEnum,
                    ),
                  )
                  as RecordResultDecisionDtoDecisionKindEnum;
          result.decisionKind = valueDes;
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
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordResultDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordResultDecisionDtoBuilder();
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

class RecordResultDecisionDtoDecisionKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'supplementary')
  static const RecordResultDecisionDtoDecisionKindEnum supplementary =
      _$recordResultDecisionDtoDecisionKindEnum_supplementary;
  @BuiltValueEnumConst(wireName: r'retake')
  static const RecordResultDecisionDtoDecisionKindEnum retake =
      _$recordResultDecisionDtoDecisionKindEnum_retake;
  @BuiltValueEnumConst(wireName: r'deferred')
  static const RecordResultDecisionDtoDecisionKindEnum deferred_ =
      _$recordResultDecisionDtoDecisionKindEnum_deferred_;

  static Serializer<RecordResultDecisionDtoDecisionKindEnum> get serializer =>
      _$recordResultDecisionDtoDecisionKindEnumSerializer;

  const RecordResultDecisionDtoDecisionKindEnum._(String name) : super(name);

  static BuiltSet<RecordResultDecisionDtoDecisionKindEnum> get values =>
      _$recordResultDecisionDtoDecisionKindEnumValues;
  static RecordResultDecisionDtoDecisionKindEnum valueOf(String name) =>
      _$recordResultDecisionDtoDecisionKindEnumValueOf(name);
}
