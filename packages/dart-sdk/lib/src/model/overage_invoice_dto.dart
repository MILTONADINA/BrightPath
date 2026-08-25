//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/overage_invoice_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'overage_invoice_dto.g.dart';

/// OverageInvoiceDto
///
/// Properties:
/// * [tenantId] - Sub-tenant to bill (must be in the owner network)
/// * [items]
@BuiltValue()
abstract class OverageInvoiceDto
    implements Built<OverageInvoiceDto, OverageInvoiceDtoBuilder> {
  /// Sub-tenant to bill (must be in the owner network)
  @BuiltValueField(wireName: r'tenantId')
  String? get tenantId;

  @BuiltValueField(wireName: r'items')
  BuiltList<OverageInvoiceItemDto> get items;

  OverageInvoiceDto._();

  factory OverageInvoiceDto([void updates(OverageInvoiceDtoBuilder b)]) =
      _$OverageInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OverageInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OverageInvoiceDto> get serializer =>
      _$OverageInvoiceDtoSerializer();
}

class _$OverageInvoiceDtoSerializer
    implements PrimitiveSerializer<OverageInvoiceDto> {
  @override
  final Iterable<Type> types = const [OverageInvoiceDto, _$OverageInvoiceDto];

  @override
  final String wireName = r'OverageInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OverageInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenantId';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(OverageInvoiceItemDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OverageInvoiceDto object, {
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
    required OverageInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(OverageInvoiceItemDto),
                    ]),
                  )
                  as BuiltList<OverageInvoiceItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OverageInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OverageInvoiceDtoBuilder();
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
