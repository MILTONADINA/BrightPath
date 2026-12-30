//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'membership_content_dto.g.dart';

/// MembershipContentDto
///
/// Properties:
/// * [teamId]
/// * [position]
/// * [jerseyNumber]
/// * [joinedDate]
@BuiltValue()
abstract class MembershipContentDto
    implements Built<MembershipContentDto, MembershipContentDtoBuilder> {
  @BuiltValueField(wireName: r'team_id')
  String get teamId;

  @BuiltValueField(wireName: r'position')
  String? get position;

  @BuiltValueField(wireName: r'jersey_number')
  int? get jerseyNumber;

  @BuiltValueField(wireName: r'joined_date')
  Date? get joinedDate;

  MembershipContentDto._();

  factory MembershipContentDto([void updates(MembershipContentDtoBuilder b)]) =
      _$MembershipContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MembershipContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MembershipContentDto> get serializer =>
      _$MembershipContentDtoSerializer();
}

class _$MembershipContentDtoSerializer
    implements PrimitiveSerializer<MembershipContentDto> {
  @override
  final Iterable<Type> types = const [
    MembershipContentDto,
    _$MembershipContentDto
  ];

  @override
  final String wireName = r'MembershipContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MembershipContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'team_id';
    yield serializers.serialize(
      object.teamId,
      specifiedType: const FullType(String),
    );
    if (object.position != null) {
      yield r'position';
      yield serializers.serialize(
        object.position,
        specifiedType: const FullType(String),
      );
    }
    if (object.jerseyNumber != null) {
      yield r'jersey_number';
      yield serializers.serialize(
        object.jerseyNumber,
        specifiedType: const FullType(int),
      );
    }
    if (object.joinedDate != null) {
      yield r'joined_date';
      yield serializers.serialize(
        object.joinedDate,
        specifiedType: const FullType(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    MembershipContentDto object, {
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
    required MembershipContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'team_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.teamId = valueDes;
          break;
        case r'position':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.position = valueDes;
          break;
        case r'jersey_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.jerseyNumber = valueDes;
          break;
        case r'joined_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.joinedDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MembershipContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MembershipContentDtoBuilder();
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
