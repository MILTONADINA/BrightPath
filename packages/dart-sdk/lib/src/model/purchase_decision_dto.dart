//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'purchase_decision_dto.g.dart';

/// PurchaseDecisionDto
///
/// Properties:
/// * [intentId]
/// * [requestId]
/// * [reviewedLines]
/// * [orderId]
/// * [action]
/// * [reason]
@BuiltValue()
abstract class PurchaseDecisionDto
    implements Built<PurchaseDecisionDto, PurchaseDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'reviewed_lines')
  int get reviewedLines;

  @BuiltValueField(wireName: r'order_id')
  String? get orderId;

  @BuiltValueField(wireName: r'action')
  PurchaseDecisionDtoActionEnum get action;
  // enum actionEnum {  APPROVE,  REJECT,  WITHDRAW,  ISSUE,  RECEIVE,  CANCEL_REQUEST,  CANCEL,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PurchaseDecisionDto._();

  factory PurchaseDecisionDto([void updates(PurchaseDecisionDtoBuilder b)]) =
      _$PurchaseDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PurchaseDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PurchaseDecisionDto> get serializer =>
      _$PurchaseDecisionDtoSerializer();
}

class _$PurchaseDecisionDtoSerializer
    implements PrimitiveSerializer<PurchaseDecisionDto> {
  @override
  final Iterable<Type> types = const [
    PurchaseDecisionDto,
    _$PurchaseDecisionDto
  ];

  @override
  final String wireName = r'PurchaseDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PurchaseDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_lines';
    yield serializers.serialize(
      object.reviewedLines,
      specifiedType: const FullType(int),
    );
    if (object.orderId != null) {
      yield r'order_id';
      yield serializers.serialize(
        object.orderId,
        specifiedType: const FullType(String),
      );
    }
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(PurchaseDecisionDtoActionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PurchaseDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PurchaseDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'request_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requestId = valueDes;
          break;
        case r'reviewed_lines':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.reviewedLines = valueDes;
          break;
        case r'order_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.orderId = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PurchaseDecisionDtoActionEnum),
          ) as PurchaseDecisionDtoActionEnum;
          result.action = valueDes;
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
  PurchaseDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PurchaseDecisionDtoBuilder();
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

class PurchaseDecisionDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const PurchaseDecisionDtoActionEnum APPROVE =
      _$purchaseDecisionDtoActionEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const PurchaseDecisionDtoActionEnum REJECT =
      _$purchaseDecisionDtoActionEnum_REJECT;
  @BuiltValueEnumConst(wireName: r'WITHDRAW')
  static const PurchaseDecisionDtoActionEnum WITHDRAW =
      _$purchaseDecisionDtoActionEnum_WITHDRAW;
  @BuiltValueEnumConst(wireName: r'ISSUE')
  static const PurchaseDecisionDtoActionEnum ISSUE =
      _$purchaseDecisionDtoActionEnum_ISSUE;
  @BuiltValueEnumConst(wireName: r'RECEIVE')
  static const PurchaseDecisionDtoActionEnum RECEIVE =
      _$purchaseDecisionDtoActionEnum_RECEIVE;
  @BuiltValueEnumConst(wireName: r'CANCEL_REQUEST')
  static const PurchaseDecisionDtoActionEnum CANCEL_REQUEST =
      _$purchaseDecisionDtoActionEnum_CANCEL_REQUEST;
  @BuiltValueEnumConst(wireName: r'CANCEL')
  static const PurchaseDecisionDtoActionEnum CANCEL =
      _$purchaseDecisionDtoActionEnum_CANCEL;

  static Serializer<PurchaseDecisionDtoActionEnum> get serializer =>
      _$purchaseDecisionDtoActionEnumSerializer;

  const PurchaseDecisionDtoActionEnum._(String name) : super(name);

  static BuiltSet<PurchaseDecisionDtoActionEnum> get values =>
      _$purchaseDecisionDtoActionEnumValues;
  static PurchaseDecisionDtoActionEnum valueOf(String name) =>
      _$purchaseDecisionDtoActionEnumValueOf(name);
}
