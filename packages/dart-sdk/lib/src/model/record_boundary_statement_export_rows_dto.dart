//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_export_rows_dto.g.dart';

/// RecordBoundaryStatementExportRowsDto
///
/// Properties:
/// * [invoices]
/// * [payments]
@BuiltValue()
abstract class RecordBoundaryStatementExportRowsDto
    implements
        Built<
          RecordBoundaryStatementExportRowsDto,
          RecordBoundaryStatementExportRowsDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoices')
  BuiltList<JsonObject> get invoices;

  @BuiltValueField(wireName: r'payments')
  BuiltList<JsonObject> get payments;

  RecordBoundaryStatementExportRowsDto._();

  factory RecordBoundaryStatementExportRowsDto([
    void updates(RecordBoundaryStatementExportRowsDtoBuilder b),
  ]) = _$RecordBoundaryStatementExportRowsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStatementExportRowsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementExportRowsDto> get serializer =>
      _$RecordBoundaryStatementExportRowsDtoSerializer();
}

class _$RecordBoundaryStatementExportRowsDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStatementExportRowsDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementExportRowsDto,
    _$RecordBoundaryStatementExportRowsDto,
  ];

  @override
  final String wireName = r'RecordBoundaryStatementExportRowsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementExportRowsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoices';
    yield serializers.serialize(
      object.invoices,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'payments';
    yield serializers.serialize(
      object.payments,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryStatementExportRowsDto object, {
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
    required RecordBoundaryStatementExportRowsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.invoices.replace(valueDes);
          break;
        case r'payments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.payments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryStatementExportRowsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStatementExportRowsDtoBuilder();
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
