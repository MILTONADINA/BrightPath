//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_house_dto.g.dart';

/// CreateHouseDto
///
/// Properties:
/// * [name] - House name
/// * [color] - House color
/// * [motto] - House motto
/// * [houseMasterId] - House master (staff) ID
@BuiltValue()
abstract class CreateHouseDto
    implements Built<CreateHouseDto, CreateHouseDtoBuilder> {
  /// House name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// House color
  @BuiltValueField(wireName: r'color')
  String? get color;

  /// House motto
  @BuiltValueField(wireName: r'motto')
  String? get motto;

  /// House master (staff) ID
  @BuiltValueField(wireName: r'house_master_id')
  String? get houseMasterId;

  CreateHouseDto._();

  factory CreateHouseDto([void updates(CreateHouseDtoBuilder b)]) =
      _$CreateHouseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateHouseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateHouseDto> get serializer =>
      _$CreateHouseDtoSerializer();
}

class _$CreateHouseDtoSerializer
    implements PrimitiveSerializer<CreateHouseDto> {
  @override
  final Iterable<Type> types = const [CreateHouseDto, _$CreateHouseDto];

  @override
  final String wireName = r'CreateHouseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateHouseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.color != null) {
      yield r'color';
      yield serializers.serialize(
        object.color,
        specifiedType: const FullType(String),
      );
    }
    if (object.motto != null) {
      yield r'motto';
      yield serializers.serialize(
        object.motto,
        specifiedType: const FullType(String),
      );
    }
    if (object.houseMasterId != null) {
      yield r'house_master_id';
      yield serializers.serialize(
        object.houseMasterId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateHouseDto object, {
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
    required CreateHouseDtoBuilder result,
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
        case r'color':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.color = valueDes;
          break;
        case r'motto':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.motto = valueDes;
          break;
        case r'house_master_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.houseMasterId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateHouseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateHouseDtoBuilder();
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
