//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_tenant_invoice_dto.g.dart';

/// CreateTenantInvoiceDto
///
/// Properties:
/// * [clientRequestId] - One client-minted UUID per logical invoice creation intent
/// * [amount]
/// * [description]
/// * [dueDate] - Tenant-local calendar day (YYYY-MM-DD). Legacy date-time input is normalized to the tenant timezone before storage.
@BuiltValue()
abstract class CreateTenantInvoiceDto
    implements Built<CreateTenantInvoiceDto, CreateTenantInvoiceDtoBuilder> {
  /// One client-minted UUID per logical invoice creation intent
  @BuiltValueField(wireName: r'clientRequestId')
  String get clientRequestId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'description')
  String get description;

  /// Tenant-local calendar day (YYYY-MM-DD). Legacy date-time input is normalized to the tenant timezone before storage.
  @BuiltValueField(wireName: r'due_date')
  String get dueDate;

  CreateTenantInvoiceDto._();

  factory CreateTenantInvoiceDto([
    void updates(CreateTenantInvoiceDtoBuilder b),
  ]) = _$CreateTenantInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTenantInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTenantInvoiceDto> get serializer =>
      _$CreateTenantInvoiceDtoSerializer();
}

class _$CreateTenantInvoiceDtoSerializer
    implements PrimitiveSerializer<CreateTenantInvoiceDto> {
  @override
  final Iterable<Type> types = const [
    CreateTenantInvoiceDto,
    _$CreateTenantInvoiceDto,
  ];

  @override
  final String wireName = r'CreateTenantInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTenantInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'clientRequestId';
    yield serializers.serialize(
      object.clientRequestId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTenantInvoiceDto object, {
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
    required CreateTenantInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'clientRequestId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientRequestId = valueDes;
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTenantInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTenantInvoiceDtoBuilder();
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
