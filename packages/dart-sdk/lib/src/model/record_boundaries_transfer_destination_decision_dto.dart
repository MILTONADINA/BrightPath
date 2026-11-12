//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_transfer_destination_decision_dto.g.dart';

/// RecordBoundariesTransferDestinationDecisionDto
///
/// Properties:
/// * [decision]
/// * [reason] - Reason kept at the destination school
/// * [intentId] - Client intent id; a retry with the same intent returns the same decision
@BuiltValue()
abstract class RecordBoundariesTransferDestinationDecisionDto
    implements
        Built<
          RecordBoundariesTransferDestinationDecisionDto,
          RecordBoundariesTransferDestinationDecisionDtoBuilder
        > {
  @BuiltValueField(wireName: r'decision')
  RecordBoundariesTransferDestinationDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  accept,  refuse,  };

  /// Reason kept at the destination school
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Client intent id; a retry with the same intent returns the same decision
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordBoundariesTransferDestinationDecisionDto._();

  factory RecordBoundariesTransferDestinationDecisionDto([
    void updates(RecordBoundariesTransferDestinationDecisionDtoBuilder b),
  ]) = _$RecordBoundariesTransferDestinationDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesTransferDestinationDecisionDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesTransferDestinationDecisionDto>
  get serializer =>
      _$RecordBoundariesTransferDestinationDecisionDtoSerializer();
}

class _$RecordBoundariesTransferDestinationDecisionDtoSerializer
    implements
        PrimitiveSerializer<RecordBoundariesTransferDestinationDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesTransferDestinationDecisionDto,
    _$RecordBoundariesTransferDestinationDecisionDto,
  ];

  @override
  final String wireName = r'RecordBoundariesTransferDestinationDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesTransferDestinationDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        RecordBoundariesTransferDestinationDecisionDtoDecisionEnum,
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
    RecordBoundariesTransferDestinationDecisionDto object, {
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
    required RecordBoundariesTransferDestinationDecisionDtoBuilder result,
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
              RecordBoundariesTransferDestinationDecisionDtoDecisionEnum,
            ),
          ) as RecordBoundariesTransferDestinationDecisionDtoDecisionEnum;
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
  RecordBoundariesTransferDestinationDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesTransferDestinationDecisionDtoBuilder();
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

class RecordBoundariesTransferDestinationDecisionDtoDecisionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accept')
  static const RecordBoundariesTransferDestinationDecisionDtoDecisionEnum
  accept = _$recordBoundariesTransferDestinationDecisionDtoDecisionEnum_accept;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const RecordBoundariesTransferDestinationDecisionDtoDecisionEnum
  refuse = _$recordBoundariesTransferDestinationDecisionDtoDecisionEnum_refuse;

  static Serializer<RecordBoundariesTransferDestinationDecisionDtoDecisionEnum>
  get serializer =>
      _$recordBoundariesTransferDestinationDecisionDtoDecisionEnumSerializer;

  const RecordBoundariesTransferDestinationDecisionDtoDecisionEnum._(
    String name,
  ) : super(name);

  static BuiltSet<RecordBoundariesTransferDestinationDecisionDtoDecisionEnum>
  get values =>
      _$recordBoundariesTransferDestinationDecisionDtoDecisionEnumValues;
  static RecordBoundariesTransferDestinationDecisionDtoDecisionEnum valueOf(
    String name,
  ) =>
      _$recordBoundariesTransferDestinationDecisionDtoDecisionEnumValueOf(name);
}
