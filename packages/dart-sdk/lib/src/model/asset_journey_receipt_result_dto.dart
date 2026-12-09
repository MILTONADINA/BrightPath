//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_receipt_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/asset_journey_receipt_line_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_receipt_result_dto.g.dart';

/// AssetJourneyReceiptResultDto
///
/// Properties:
/// * [receipt]
/// * [lines]
/// * [replayed] - True when an earlier receipt is returned (same intent or delivery note)
@BuiltValue()
abstract class AssetJourneyReceiptResultDto
    implements
        Built<
          AssetJourneyReceiptResultDto,
          AssetJourneyReceiptResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'receipt')
  AssetJourneyReceiptRowDto get receipt;

  @BuiltValueField(wireName: r'lines')
  BuiltList<AssetJourneyReceiptLineRowDto> get lines;

  /// True when an earlier receipt is returned (same intent or delivery note)
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetJourneyReceiptResultDto._();

  factory AssetJourneyReceiptResultDto([
    void updates(AssetJourneyReceiptResultDtoBuilder b),
  ]) = _$AssetJourneyReceiptResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyReceiptResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyReceiptResultDto> get serializer =>
      _$AssetJourneyReceiptResultDtoSerializer();
}

class _$AssetJourneyReceiptResultDtoSerializer
    implements PrimitiveSerializer<AssetJourneyReceiptResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyReceiptResultDto,
    _$AssetJourneyReceiptResultDto,
  ];

  @override
  final String wireName = r'AssetJourneyReceiptResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyReceiptResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receipt';
    yield serializers.serialize(
      object.receipt,
      specifiedType: const FullType(AssetJourneyReceiptRowDto),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyReceiptLineRowDto),
      ]),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyReceiptResultDto object, {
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
    required AssetJourneyReceiptResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receipt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetJourneyReceiptRowDto),
                  )
                  as AssetJourneyReceiptRowDto;
          result.receipt.replace(valueDes);
          break;
        case r'lines':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyReceiptLineRowDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyReceiptLineRowDto>;
          result.lines.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyReceiptResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyReceiptResultDtoBuilder();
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
