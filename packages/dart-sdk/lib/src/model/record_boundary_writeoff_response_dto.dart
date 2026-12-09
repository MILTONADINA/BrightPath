//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_writeoff_response_dto.g.dart';

/// RecordBoundaryWriteoffResponseDto
///
/// Properties:
/// * [id]
/// * [invoiceId]
/// * [studentId]
/// * [currency]
/// * [amount]
/// * [reason]
/// * [state]
/// * [policyVersionId]
/// * [basisTotalAmount]
/// * [basisAmountPaid]
/// * [preparedBy]
/// * [preparedAt]
/// * [approvedBy]
/// * [approvedAt]
@BuiltValue()
abstract class RecordBoundaryWriteoffResponseDto
    implements
        Built<
          RecordBoundaryWriteoffResponseDto,
          RecordBoundaryWriteoffResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'state')
  RecordBoundaryWriteoffResponseDtoStateEnum get state;
  // enum stateEnum {  PREPARED,  APPROVED,  };

  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  @BuiltValueField(wireName: r'basis_total_amount')
  String get basisTotalAmount;

  @BuiltValueField(wireName: r'basis_amount_paid')
  String get basisAmountPaid;

  @BuiltValueField(wireName: r'prepared_by')
  String get preparedBy;

  @BuiltValueField(wireName: r'prepared_at')
  DateTime get preparedAt;

  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  RecordBoundaryWriteoffResponseDto._();

  factory RecordBoundaryWriteoffResponseDto([
    void updates(RecordBoundaryWriteoffResponseDtoBuilder b),
  ]) = _$RecordBoundaryWriteoffResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryWriteoffResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryWriteoffResponseDto> get serializer =>
      _$RecordBoundaryWriteoffResponseDtoSerializer();
}

class _$RecordBoundaryWriteoffResponseDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryWriteoffResponseDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryWriteoffResponseDto,
    _$RecordBoundaryWriteoffResponseDto,
  ];

  @override
  final String wireName = r'RecordBoundaryWriteoffResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryWriteoffResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RecordBoundaryWriteoffResponseDtoStateEnum),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'basis_total_amount';
    yield serializers.serialize(
      object.basisTotalAmount,
      specifiedType: const FullType(String),
    );
    yield r'basis_amount_paid';
    yield serializers.serialize(
      object.basisAmountPaid,
      specifiedType: const FullType(String),
    );
    yield r'prepared_by';
    yield serializers.serialize(
      object.preparedBy,
      specifiedType: const FullType(String),
    );
    yield r'prepared_at';
    yield serializers.serialize(
      object.preparedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'approved_by';
    yield object.approvedBy == null
        ? null
        : serializers.serialize(
            object.approvedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'approved_at';
    yield object.approvedAt == null
        ? null
        : serializers.serialize(
            object.approvedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryWriteoffResponseDto object, {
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
    required RecordBoundaryWriteoffResponseDtoBuilder result,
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
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundaryWriteoffResponseDtoStateEnum,
                    ),
                  )
                  as RecordBoundaryWriteoffResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersionId = valueDes;
          break;
        case r'basis_total_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.basisTotalAmount = valueDes;
          break;
        case r'basis_amount_paid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.basisAmountPaid = valueDes;
          break;
        case r'prepared_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.preparedBy = valueDes;
          break;
        case r'prepared_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.preparedAt = valueDes;
          break;
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryWriteoffResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryWriteoffResponseDtoBuilder();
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

class RecordBoundaryWriteoffResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PREPARED')
  static const RecordBoundaryWriteoffResponseDtoStateEnum PREPARED =
      _$recordBoundaryWriteoffResponseDtoStateEnum_PREPARED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const RecordBoundaryWriteoffResponseDtoStateEnum APPROVED =
      _$recordBoundaryWriteoffResponseDtoStateEnum_APPROVED;

  static Serializer<RecordBoundaryWriteoffResponseDtoStateEnum>
  get serializer => _$recordBoundaryWriteoffResponseDtoStateEnumSerializer;

  const RecordBoundaryWriteoffResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<RecordBoundaryWriteoffResponseDtoStateEnum> get values =>
      _$recordBoundaryWriteoffResponseDtoStateEnumValues;
  static RecordBoundaryWriteoffResponseDtoStateEnum valueOf(String name) =>
      _$recordBoundaryWriteoffResponseDtoStateEnumValueOf(name);
}
