//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_trade_dto.g.dart';

/// CreateTradeDto
///
/// Properties:
/// * [name] - Trade name
/// * [code] - Trade code
/// * [tradeCategory] - Category
/// * [description] - Description
@BuiltValue()
abstract class CreateTradeDto
    implements Built<CreateTradeDto, CreateTradeDtoBuilder> {
  /// Trade name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Trade code
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Category
  @BuiltValueField(wireName: r'trade_category')
  String? get tradeCategory;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  CreateTradeDto._();

  factory CreateTradeDto([void updates(CreateTradeDtoBuilder b)]) =
      _$CreateTradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTradeDto> get serializer =>
      _$CreateTradeDtoSerializer();
}

class _$CreateTradeDtoSerializer
    implements PrimitiveSerializer<CreateTradeDto> {
  @override
  final Iterable<Type> types = const [CreateTradeDto, _$CreateTradeDto];

  @override
  final String wireName = r'CreateTradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTradeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    if (object.tradeCategory != null) {
      yield r'trade_category';
      yield serializers.serialize(
        object.tradeCategory,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTradeDto object, {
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
    required CreateTradeDtoBuilder result,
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
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'trade_category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tradeCategory = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTradeDtoBuilder();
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
