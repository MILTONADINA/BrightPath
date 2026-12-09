//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_hod_announcement_dto.g.dart';

/// CreateHodAnnouncementDto
///
/// Properties:
/// * [title] - Announcement title
/// * [content] - Announcement content
/// * [targetAudience] - Target audience for the announcement
@BuiltValue()
abstract class CreateHodAnnouncementDto
    implements
        Built<CreateHodAnnouncementDto, CreateHodAnnouncementDtoBuilder> {
  /// Announcement title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Announcement content
  @BuiltValueField(wireName: r'content')
  String get content;

  /// Target audience for the announcement
  @BuiltValueField(wireName: r'target_audience')
  CreateHodAnnouncementDtoTargetAudienceEnum get targetAudience;
  // enum targetAudienceEnum {  all,  staff,  students,  };

  CreateHodAnnouncementDto._();

  factory CreateHodAnnouncementDto([
    void updates(CreateHodAnnouncementDtoBuilder b),
  ]) = _$CreateHodAnnouncementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateHodAnnouncementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateHodAnnouncementDto> get serializer =>
      _$CreateHodAnnouncementDtoSerializer();
}

class _$CreateHodAnnouncementDtoSerializer
    implements PrimitiveSerializer<CreateHodAnnouncementDto> {
  @override
  final Iterable<Type> types = const [
    CreateHodAnnouncementDto,
    _$CreateHodAnnouncementDto,
  ];

  @override
  final String wireName = r'CreateHodAnnouncementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateHodAnnouncementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    yield r'target_audience';
    yield serializers.serialize(
      object.targetAudience,
      specifiedType: const FullType(CreateHodAnnouncementDtoTargetAudienceEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateHodAnnouncementDto object, {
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
    required CreateHodAnnouncementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        case r'target_audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateHodAnnouncementDtoTargetAudienceEnum,
                    ),
                  )
                  as CreateHodAnnouncementDtoTargetAudienceEnum;
          result.targetAudience = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateHodAnnouncementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateHodAnnouncementDtoBuilder();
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

class CreateHodAnnouncementDtoTargetAudienceEnum extends EnumClass {
  /// Target audience for the announcement
  @BuiltValueEnumConst(wireName: r'all')
  static const CreateHodAnnouncementDtoTargetAudienceEnum all =
      _$createHodAnnouncementDtoTargetAudienceEnum_all;

  /// Target audience for the announcement
  @BuiltValueEnumConst(wireName: r'staff')
  static const CreateHodAnnouncementDtoTargetAudienceEnum staff =
      _$createHodAnnouncementDtoTargetAudienceEnum_staff;

  /// Target audience for the announcement
  @BuiltValueEnumConst(wireName: r'students')
  static const CreateHodAnnouncementDtoTargetAudienceEnum students =
      _$createHodAnnouncementDtoTargetAudienceEnum_students;

  static Serializer<CreateHodAnnouncementDtoTargetAudienceEnum>
  get serializer => _$createHodAnnouncementDtoTargetAudienceEnumSerializer;

  const CreateHodAnnouncementDtoTargetAudienceEnum._(String name) : super(name);

  static BuiltSet<CreateHodAnnouncementDtoTargetAudienceEnum> get values =>
      _$createHodAnnouncementDtoTargetAudienceEnumValues;
  static CreateHodAnnouncementDtoTargetAudienceEnum valueOf(String name) =>
      _$createHodAnnouncementDtoTargetAudienceEnumValueOf(name);
}
