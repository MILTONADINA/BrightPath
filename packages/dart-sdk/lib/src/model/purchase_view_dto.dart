//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/purchase_line_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'purchase_view_dto.g.dart';

/// PurchaseViewDto
///
/// Properties:
/// * [requestId]
/// * [reviewedLines]
/// * [lines]
/// * [currency]
/// * [total]
/// * [status]
/// * [canApprove]
/// * [canReceive]
/// * [orderId]
/// * [number]
/// * [reason]
/// * [actions]
@BuiltValue()
abstract class PurchaseViewDto
    implements Built<PurchaseViewDto, PurchaseViewDtoBuilder> {
  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'reviewed_lines')
  int get reviewedLines;

  @BuiltValueField(wireName: r'lines')
  BuiltList<PurchaseLineViewDto> get lines;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'total')
  String get total;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'canApprove')
  bool get canApprove;

  @BuiltValueField(wireName: r'canReceive')
  bool get canReceive;

  @BuiltValueField(wireName: r'order_id')
  String? get orderId;

  @BuiltValueField(wireName: r'number')
  num? get number;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'actions')
  BuiltList<PurchaseViewDtoActionsEnum> get actions;
  // enum actionsEnum {  APPROVE,  REJECT,  WITHDRAW,  ISSUE,  RECEIVE,  CANCEL_REQUEST,  CANCEL,  };

  PurchaseViewDto._();

  factory PurchaseViewDto([void updates(PurchaseViewDtoBuilder b)]) =
      _$PurchaseViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PurchaseViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PurchaseViewDto> get serializer =>
      _$PurchaseViewDtoSerializer();
}

class _$PurchaseViewDtoSerializer
    implements PrimitiveSerializer<PurchaseViewDto> {
  @override
  final Iterable<Type> types = const [PurchaseViewDto, _$PurchaseViewDto];

  @override
  final String wireName = r'PurchaseViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PurchaseViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [FullType(PurchaseLineViewDto)]),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'total';
    yield serializers.serialize(
      object.total,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'canApprove';
    yield serializers.serialize(
      object.canApprove,
      specifiedType: const FullType(bool),
    );
    yield r'canReceive';
    yield serializers.serialize(
      object.canReceive,
      specifiedType: const FullType(bool),
    );
    if (object.orderId != null) {
      yield r'order_id';
      yield serializers.serialize(
        object.orderId,
        specifiedType: const FullType(String),
      );
    }
    if (object.number != null) {
      yield r'number';
      yield serializers.serialize(
        object.number,
        specifiedType: const FullType(num),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    yield r'actions';
    yield serializers.serialize(
      object.actions,
      specifiedType:
          const FullType(BuiltList, [FullType(PurchaseViewDtoActionsEnum)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PurchaseViewDto object, {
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
    required PurchaseViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'lines':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PurchaseLineViewDto)]),
          ) as BuiltList<PurchaseLineViewDto>;
          result.lines.replace(valueDes);
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'total':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.total = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'canApprove':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canApprove = valueDes;
          break;
        case r'canReceive':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canReceive = valueDes;
          break;
        case r'order_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.orderId = valueDes;
          break;
        case r'number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.number = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'actions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(PurchaseViewDtoActionsEnum)]),
          ) as BuiltList<PurchaseViewDtoActionsEnum>;
          result.actions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PurchaseViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PurchaseViewDtoBuilder();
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

class PurchaseViewDtoActionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const PurchaseViewDtoActionsEnum APPROVE =
      _$purchaseViewDtoActionsEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const PurchaseViewDtoActionsEnum REJECT =
      _$purchaseViewDtoActionsEnum_REJECT;
  @BuiltValueEnumConst(wireName: r'WITHDRAW')
  static const PurchaseViewDtoActionsEnum WITHDRAW =
      _$purchaseViewDtoActionsEnum_WITHDRAW;
  @BuiltValueEnumConst(wireName: r'ISSUE')
  static const PurchaseViewDtoActionsEnum ISSUE =
      _$purchaseViewDtoActionsEnum_ISSUE;
  @BuiltValueEnumConst(wireName: r'RECEIVE')
  static const PurchaseViewDtoActionsEnum RECEIVE =
      _$purchaseViewDtoActionsEnum_RECEIVE;
  @BuiltValueEnumConst(wireName: r'CANCEL_REQUEST')
  static const PurchaseViewDtoActionsEnum CANCEL_REQUEST =
      _$purchaseViewDtoActionsEnum_CANCEL_REQUEST;
  @BuiltValueEnumConst(wireName: r'CANCEL')
  static const PurchaseViewDtoActionsEnum CANCEL =
      _$purchaseViewDtoActionsEnum_CANCEL;

  static Serializer<PurchaseViewDtoActionsEnum> get serializer =>
      _$purchaseViewDtoActionsEnumSerializer;

  const PurchaseViewDtoActionsEnum._(String name) : super(name);

  static BuiltSet<PurchaseViewDtoActionsEnum> get values =>
      _$purchaseViewDtoActionsEnumValues;
  static PurchaseViewDtoActionsEnum valueOf(String name) =>
      _$purchaseViewDtoActionsEnumValueOf(name);
}
