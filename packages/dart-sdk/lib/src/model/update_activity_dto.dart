//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_activity_dto.g.dart';

/// UpdateActivityDto
///
/// Properties:
/// * [name] - Activity name
/// * [description] - Description
/// * [category] - Category
/// * [status] - Status
/// * [maxParticipants] - Max participants
@BuiltValue()
abstract class UpdateActivityDto implements Built<UpdateActivityDto, UpdateActivityDtoBuilder> {
  /// Activity name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Max participants
  @BuiltValueField(wireName: r'max_participants')
  num? get maxParticipants;

  UpdateActivityDto._();

  factory UpdateActivityDto([void updates(UpdateActivityDtoBuilder b)]) = _$UpdateActivityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateActivityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateActivityDto> get serializer => _$UpdateActivityDtoSerializer();
}

class _$UpdateActivityDtoSerializer implements PrimitiveSerializer<UpdateActivityDto> {
  @override
  final Iterable<Type> types = const [UpdateActivityDto, _$UpdateActivityDto];

  @override
  final String wireName = r'UpdateActivityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateActivityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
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
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxParticipants != null) {
      yield r'max_participants';
      yield serializers.serialize(
        object.maxParticipants,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateActivityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateActivityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'category':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.category = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'max_participants':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxParticipants = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateActivityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateActivityDtoBuilder();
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

