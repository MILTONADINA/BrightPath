//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_invoice_dto.g.dart';

/// UpdateInvoiceDto
///
/// Properties:
/// * [status]
/// * [amountPaid] - This field is refused; collection is recorded through the payment and receipt operations.
/// * [dueDate]
/// * [notes]
@BuiltValue()
abstract class UpdateInvoiceDto
    implements Built<UpdateInvoiceDto, UpdateInvoiceDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  UpdateInvoiceDtoStatusEnum? get status;
  // enum statusEnum {  draft,  pending,  overdue,  };

  /// This field is refused; collection is recorded through the payment and receipt operations.
  @Deprecated('amountPaid has been deprecated')
  @BuiltValueField(wireName: r'amount_paid')
  String? get amountPaid;

  @BuiltValueField(wireName: r'due_date')
  Date? get dueDate;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateInvoiceDto._();

  factory UpdateInvoiceDto([void updates(UpdateInvoiceDtoBuilder b)]) =
      _$UpdateInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateInvoiceDto> get serializer =>
      _$UpdateInvoiceDtoSerializer();
}

class _$UpdateInvoiceDtoSerializer
    implements PrimitiveSerializer<UpdateInvoiceDto> {
  @override
  final Iterable<Type> types = const [UpdateInvoiceDto, _$UpdateInvoiceDto];

  @override
  final String wireName = r'UpdateInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateInvoiceDtoStatusEnum),
      );
    }
    if (object.amountPaid != null) {
      yield r'amount_paid';
      yield serializers.serialize(
        object.amountPaid,
        specifiedType: const FullType(String),
      );
    }
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
        specifiedType: const FullType(Date),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateInvoiceDto object, {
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
    required UpdateInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdateInvoiceDtoStatusEnum),
                  )
                  as UpdateInvoiceDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'amount_paid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountPaid = valueDes;
          break;
        case r'due_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.dueDate = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateInvoiceDtoBuilder();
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

class UpdateInvoiceDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const UpdateInvoiceDtoStatusEnum draft =
      _$updateInvoiceDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'pending')
  static const UpdateInvoiceDtoStatusEnum pending =
      _$updateInvoiceDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'overdue')
  static const UpdateInvoiceDtoStatusEnum overdue =
      _$updateInvoiceDtoStatusEnum_overdue;

  static Serializer<UpdateInvoiceDtoStatusEnum> get serializer =>
      _$updateInvoiceDtoStatusEnumSerializer;

  const UpdateInvoiceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateInvoiceDtoStatusEnum> get values =>
      _$updateInvoiceDtoStatusEnumValues;
  static UpdateInvoiceDtoStatusEnum valueOf(String name) =>
      _$updateInvoiceDtoStatusEnumValueOf(name);
}
