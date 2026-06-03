//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_activity_dto.g.dart';

/// CreateActivityDto
///
/// Properties:
/// * [name] - Activity name
/// * [description] - Activity description
/// * [category] - Category
/// * [status] - Status
/// * [maxParticipants] - Max participants
/// * [patronId] - Patron/Supervisor ID
/// * [schedule] - Schedule description
/// * [venue] - Venue/location
@BuiltValue()
abstract class CreateActivityDto implements Built<CreateActivityDto, CreateActivityDtoBuilder> {
  /// Activity name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Activity description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Status
  @BuiltValueField(wireName: r'status')
  CreateActivityDtoStatusEnum? get status;
  // enum statusEnum {  active,  inactive,  suspended,  };

  /// Max participants
  @BuiltValueField(wireName: r'max_participants')
  num? get maxParticipants;

  /// Patron/Supervisor ID
  @BuiltValueField(wireName: r'patron_id')
  String? get patronId;

  /// Schedule description
  @BuiltValueField(wireName: r'schedule')
  String? get schedule;

  /// Venue/location
  @BuiltValueField(wireName: r'venue')
  String? get venue;

  CreateActivityDto._();

  factory CreateActivityDto([void updates(CreateActivityDtoBuilder b)]) = _$CreateActivityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateActivityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateActivityDto> get serializer => _$CreateActivityDtoSerializer();
}

class _$CreateActivityDtoSerializer implements PrimitiveSerializer<CreateActivityDto> {
  @override
  final Iterable<Type> types = const [CreateActivityDto, _$CreateActivityDto];

  @override
  final String wireName = r'CreateActivityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateActivityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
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
        specifiedType: const FullType(CreateActivityDtoStatusEnum),
      );
    }
    if (object.maxParticipants != null) {
      yield r'max_participants';
      yield serializers.serialize(
        object.maxParticipants,
        specifiedType: const FullType(num),
      );
    }
    if (object.patronId != null) {
      yield r'patron_id';
      yield serializers.serialize(
        object.patronId,
        specifiedType: const FullType(String),
      );
    }
    if (object.schedule != null) {
      yield r'schedule';
      yield serializers.serialize(
        object.schedule,
        specifiedType: const FullType(String),
      );
    }
    if (object.venue != null) {
      yield r'venue';
      yield serializers.serialize(
        object.venue,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateActivityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateActivityDtoBuilder result,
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
            specifiedType: const FullType(CreateActivityDtoStatusEnum),
          ) as CreateActivityDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'max_participants':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.maxParticipants = valueDes;
          break;
        case r'patron_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.patronId = valueDes;
          break;
        case r'schedule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schedule = valueDes;
          break;
        case r'venue':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.venue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateActivityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateActivityDtoBuilder();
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

class CreateActivityDtoStatusEnum extends EnumClass {

  /// Status
  @BuiltValueEnumConst(wireName: r'active')
  static const CreateActivityDtoStatusEnum active = _$createActivityDtoStatusEnum_active;
  /// Status
  @BuiltValueEnumConst(wireName: r'inactive')
  static const CreateActivityDtoStatusEnum inactive = _$createActivityDtoStatusEnum_inactive;
  /// Status
  @BuiltValueEnumConst(wireName: r'suspended')
  static const CreateActivityDtoStatusEnum suspended = _$createActivityDtoStatusEnum_suspended;

  static Serializer<CreateActivityDtoStatusEnum> get serializer => _$createActivityDtoStatusEnumSerializer;

  const CreateActivityDtoStatusEnum._(String name): super(name);

  static BuiltSet<CreateActivityDtoStatusEnum> get values => _$createActivityDtoStatusEnumValues;
  static CreateActivityDtoStatusEnum valueOf(String name) => _$createActivityDtoStatusEnumValueOf(name);
}

