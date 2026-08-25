//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'void_invoice_dto.g.dart';

/// VoidInvoiceDto
///
/// Properties:
/// * [metadata] - Void context (reason / timestamp), persisted into notes
@BuiltValue()
abstract class VoidInvoiceDto
    implements Built<VoidInvoiceDto, VoidInvoiceDtoBuilder> {
  /// Void context (reason / timestamp), persisted into notes
  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  VoidInvoiceDto._();

  factory VoidInvoiceDto([void updates(VoidInvoiceDtoBuilder b)]) =
      _$VoidInvoiceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VoidInvoiceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VoidInvoiceDto> get serializer =>
      _$VoidInvoiceDtoSerializer();
}

class _$VoidInvoiceDtoSerializer
    implements PrimitiveSerializer<VoidInvoiceDto> {
  @override
  final Iterable<Type> types = const [VoidInvoiceDto, _$VoidInvoiceDto];

  @override
  final String wireName = r'VoidInvoiceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VoidInvoiceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    VoidInvoiceDto object, {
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
    required VoidInvoiceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.metadata.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VoidInvoiceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VoidInvoiceDtoBuilder();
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
