//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_club_dto.g.dart';

/// CreateClubDto
///
/// Properties:
/// * [name] - Club name
/// * [category] - Club category
/// * [description] - Club description
/// * [patronId] - Patron (staff) identifier
/// * [meetingSchedule] - Meeting schedule
/// * [meetingLocation] - Meeting location
/// * [maxMembers] - Maximum number of members
/// * [requirements] - Requirements for joining
@BuiltValue()
abstract class CreateClubDto
    implements Built<CreateClubDto, CreateClubDtoBuilder> {
  /// Club name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Club category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Club description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Patron (staff) identifier
  @BuiltValueField(wireName: r'patron_id')
  String? get patronId;

  /// Meeting schedule
  @BuiltValueField(wireName: r'meeting_schedule')
  String? get meetingSchedule;

  /// Meeting location
  @BuiltValueField(wireName: r'meeting_location')
  String? get meetingLocation;

  /// Maximum number of members
  @BuiltValueField(wireName: r'max_members')
  num? get maxMembers;

  /// Requirements for joining
  @BuiltValueField(wireName: r'requirements')
  String? get requirements;

  CreateClubDto._();

  factory CreateClubDto([void updates(CreateClubDtoBuilder b)]) =
      _$CreateClubDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateClubDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateClubDto> get serializer =>
      _$CreateClubDtoSerializer();
}

class _$CreateClubDtoSerializer implements PrimitiveSerializer<CreateClubDto> {
  @override
  final Iterable<Type> types = const [CreateClubDto, _$CreateClubDto];

  @override
  final String wireName = r'CreateClubDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateClubDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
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
    if (object.patronId != null) {
      yield r'patron_id';
      yield serializers.serialize(
        object.patronId,
        specifiedType: const FullType(String),
      );
    }
    if (object.meetingSchedule != null) {
      yield r'meeting_schedule';
      yield serializers.serialize(
        object.meetingSchedule,
        specifiedType: const FullType(String),
      );
    }
    if (object.meetingLocation != null) {
      yield r'meeting_location';
      yield serializers.serialize(
        object.meetingLocation,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxMembers != null) {
      yield r'max_members';
      yield serializers.serialize(
        object.maxMembers,
        specifiedType: const FullType(num),
      );
    }
    if (object.requirements != null) {
      yield r'requirements';
      yield serializers.serialize(
        object.requirements,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateClubDto object, {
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
    required CreateClubDtoBuilder result,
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
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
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
        case r'patron_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.patronId = valueDes;
          break;
        case r'meeting_schedule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.meetingSchedule = valueDes;
          break;
        case r'meeting_location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.meetingLocation = valueDes;
          break;
        case r'max_members':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMembers = valueDes;
          break;
        case r'requirements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requirements = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateClubDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateClubDtoBuilder();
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
