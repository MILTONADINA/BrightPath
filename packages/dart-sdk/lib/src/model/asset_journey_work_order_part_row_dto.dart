//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_work_order_part_row_dto.g.dart';

/// AssetJourneyWorkOrderPartRowDto
///
/// Properties:
/// * [name]
/// * [quantity] - Exact decimal string
/// * [unit]
@BuiltValue()
abstract class AssetJourneyWorkOrderPartRowDto
    implements
        Built<
          AssetJourneyWorkOrderPartRowDto,
          AssetJourneyWorkOrderPartRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Exact decimal string
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  AssetJourneyWorkOrderPartRowDto._();

  factory AssetJourneyWorkOrderPartRowDto([
    void updates(AssetJourneyWorkOrderPartRowDtoBuilder b),
  ]) = _$AssetJourneyWorkOrderPartRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyWorkOrderPartRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyWorkOrderPartRowDto> get serializer =>
      _$AssetJourneyWorkOrderPartRowDtoSerializer();
}

class _$AssetJourneyWorkOrderPartRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyWorkOrderPartRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyWorkOrderPartRowDto,
    _$AssetJourneyWorkOrderPartRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyWorkOrderPartRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyWorkOrderPartRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyWorkOrderPartRowDto object, {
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
    required AssetJourneyWorkOrderPartRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'quantity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.quantity = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyWorkOrderPartRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyWorkOrderPartRowDtoBuilder();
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
