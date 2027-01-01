//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/purchase_line_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'purchase_submit_dto.g.dart';

/// PurchaseSubmitDto
///
/// Properties:
/// * [intentId]
/// * [currency]
/// * [lines]
@BuiltValue()
abstract class PurchaseSubmitDto
    implements Built<PurchaseSubmitDto, PurchaseSubmitDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'lines')
  BuiltList<PurchaseLineDto> get lines;

  PurchaseSubmitDto._();

  factory PurchaseSubmitDto([void updates(PurchaseSubmitDtoBuilder b)]) =
      _$PurchaseSubmitDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PurchaseSubmitDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PurchaseSubmitDto> get serializer =>
      _$PurchaseSubmitDtoSerializer();
}

class _$PurchaseSubmitDtoSerializer
    implements PrimitiveSerializer<PurchaseSubmitDto> {
  @override
  final Iterable<Type> types = const [PurchaseSubmitDto, _$PurchaseSubmitDto];

  @override
  final String wireName = r'PurchaseSubmitDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PurchaseSubmitDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [FullType(PurchaseLineDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PurchaseSubmitDto object, {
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
    required PurchaseSubmitDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'lines':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PurchaseLineDto)]),
          ) as BuiltList<PurchaseLineDto>;
          result.lines.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PurchaseSubmitDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PurchaseSubmitDtoBuilder();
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
