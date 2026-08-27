//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'credit_note_response_dto.g.dart';

/// CreditNoteResponseDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [refundId]
/// * [amount]
/// * [remainingBalance]
/// * [currency]
/// * [reason]
/// * [status]
/// * [expiresAt]
/// * [createdAt]
@BuiltValue()
abstract class CreditNoteResponseDto
    implements Built<CreditNoteResponseDto, CreditNoteResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'refund_id')
  String? get refundId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'remaining_balance')
  String get remainingBalance;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'status')
  CreditNoteResponseDtoStatusEnum get status;
  // enum statusEnum {  active,  };

  @BuiltValueField(wireName: r'expires_at')
  Date? get expiresAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  CreditNoteResponseDto._();

  factory CreditNoteResponseDto([
    void updates(CreditNoteResponseDtoBuilder b),
  ]) = _$CreditNoteResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreditNoteResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreditNoteResponseDto> get serializer =>
      _$CreditNoteResponseDtoSerializer();
}

class _$CreditNoteResponseDtoSerializer
    implements PrimitiveSerializer<CreditNoteResponseDto> {
  @override
  final Iterable<Type> types = const [
    CreditNoteResponseDto,
    _$CreditNoteResponseDto,
  ];

  @override
  final String wireName = r'CreditNoteResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreditNoteResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'refund_id';
    yield object.refundId == null
        ? null
        : serializers.serialize(
            object.refundId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'remaining_balance';
    yield serializers.serialize(
      object.remainingBalance,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(CreditNoteResponseDtoStatusEnum),
    );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreditNoteResponseDto object, {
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
    required CreditNoteResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'refund_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.refundId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'remaining_balance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.remainingBalance = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreditNoteResponseDtoStatusEnum,
                    ),
                  )
                  as CreditNoteResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreditNoteResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreditNoteResponseDtoBuilder();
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

class CreditNoteResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const CreditNoteResponseDtoStatusEnum active =
      _$creditNoteResponseDtoStatusEnum_active;

  static Serializer<CreditNoteResponseDtoStatusEnum> get serializer =>
      _$creditNoteResponseDtoStatusEnumSerializer;

  const CreditNoteResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreditNoteResponseDtoStatusEnum> get values =>
      _$creditNoteResponseDtoStatusEnumValues;
  static CreditNoteResponseDtoStatusEnum valueOf(String name) =>
      _$creditNoteResponseDtoStatusEnumValueOf(name);
}
