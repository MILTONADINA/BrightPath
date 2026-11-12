//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_transfer_source_decision_dto.g.dart';

/// RecordBoundariesTransferSourceDecisionDto
///
/// Properties:
/// * [decision]
/// * [reason] - Reason kept at the source school only; it never crosses to the destination
/// * [intentId] - Client intent id; a retry with the same intent returns the same decision
@BuiltValue()
abstract class RecordBoundariesTransferSourceDecisionDto
    implements
        Built<
          RecordBoundariesTransferSourceDecisionDto,
          RecordBoundariesTransferSourceDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'decision')
  RecordBoundariesTransferSourceDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  approve,  refuse,  };

  /// Reason kept at the source school only; it never crosses to the destination
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Client intent id; a retry with the same intent returns the same decision
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordBoundariesTransferSourceDecisionDto._();

  factory RecordBoundariesTransferSourceDecisionDto([
    void updates(RecordBoundariesTransferSourceDecisionDtoBuilder b),
  ]) = _$RecordBoundariesTransferSourceDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesTransferSourceDecisionDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesTransferSourceDecisionDto> get serializer =>
      _$RecordBoundariesTransferSourceDecisionDtoSerializer();
}

class _$RecordBoundariesTransferSourceDecisionDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesTransferSourceDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesTransferSourceDecisionDto,
    _$RecordBoundariesTransferSourceDecisionDto,
  ];

  @override
  final String wireName = r'RecordBoundariesTransferSourceDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesTransferSourceDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        RecordBoundariesTransferSourceDecisionDtoDecisionEnum,
      ),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesTransferSourceDecisionDto object, {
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
    required RecordBoundariesTransferSourceDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              RecordBoundariesTransferSourceDecisionDtoDecisionEnum,
            ),
          ) as RecordBoundariesTransferSourceDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  RecordBoundariesTransferSourceDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesTransferSourceDecisionDtoBuilder();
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

class RecordBoundariesTransferSourceDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const RecordBoundariesTransferSourceDecisionDtoDecisionEnum approve =
      _$recordBoundariesTransferSourceDecisionDtoDecisionEnum_approve;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const RecordBoundariesTransferSourceDecisionDtoDecisionEnum refuse =
      _$recordBoundariesTransferSourceDecisionDtoDecisionEnum_refuse;

  static Serializer<RecordBoundariesTransferSourceDecisionDtoDecisionEnum>
  get serializer =>
      _$recordBoundariesTransferSourceDecisionDtoDecisionEnumSerializer;

  const RecordBoundariesTransferSourceDecisionDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesTransferSourceDecisionDtoDecisionEnum>
  get values => _$recordBoundariesTransferSourceDecisionDtoDecisionEnumValues;
  static RecordBoundariesTransferSourceDecisionDtoDecisionEnum valueOf(
    String name,
  ) => _$recordBoundariesTransferSourceDecisionDtoDecisionEnumValueOf(name);
}
