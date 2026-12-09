//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_ledger_adjustment_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_adjustment_page_dto.g.dart';

/// FinanceLedgerAdjustmentPageDto
///
/// Properties:
/// * [data]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
/// * [complete]
@BuiltValue()
abstract class FinanceLedgerAdjustmentPageDto
    implements
        Built<
          FinanceLedgerAdjustmentPageDto,
          FinanceLedgerAdjustmentPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceLedgerAdjustmentResponseDto> get data;

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  FinanceLedgerAdjustmentPageDto._();

  factory FinanceLedgerAdjustmentPageDto([
    void updates(FinanceLedgerAdjustmentPageDtoBuilder b),
  ]) = _$FinanceLedgerAdjustmentPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceLedgerAdjustmentPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerAdjustmentPageDto> get serializer =>
      _$FinanceLedgerAdjustmentPageDtoSerializer();
}

class _$FinanceLedgerAdjustmentPageDtoSerializer
    implements PrimitiveSerializer<FinanceLedgerAdjustmentPageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerAdjustmentPageDto,
    _$FinanceLedgerAdjustmentPageDto,
  ];

  @override
  final String wireName = r'FinanceLedgerAdjustmentPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerAdjustmentPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceLedgerAdjustmentResponseDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerAdjustmentPageDto object, {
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
    required FinanceLedgerAdjustmentPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceLedgerAdjustmentResponseDto),
                    ]),
                  )
                  as BuiltList<FinanceLedgerAdjustmentResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceLedgerAdjustmentPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerAdjustmentPageDtoBuilder();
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
