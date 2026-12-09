//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_publish_announcement_dto.g.dart';

/// DurableProcessPublishAnnouncementDto
///
/// Properties:
/// * [title]
/// * [content]
/// * [audienceRef]
/// * [classId] - Required when audience_ref is 'class'
/// * [effectiveAt]
/// * [expiresAt]
/// * [intentId]
@BuiltValue()
abstract class DurableProcessPublishAnnouncementDto
    implements
        Built<
          DurableProcessPublishAnnouncementDto,
          DurableProcessPublishAnnouncementDtoBuilder
        > {
  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'content')
  String get content;

  @BuiltValueField(wireName: r'audience_ref')
  DurableProcessPublishAnnouncementDtoAudienceRefEnum get audienceRef;
  // enum audienceRefEnum {  all,  students,  parents,  teachers,  staff,  class,  };

  /// Required when audience_ref is 'class'
  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessPublishAnnouncementDto._();

  factory DurableProcessPublishAnnouncementDto([
    void updates(DurableProcessPublishAnnouncementDtoBuilder b),
  ]) = _$DurableProcessPublishAnnouncementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessPublishAnnouncementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessPublishAnnouncementDto> get serializer =>
      _$DurableProcessPublishAnnouncementDtoSerializer();
}

class _$DurableProcessPublishAnnouncementDtoSerializer
    implements PrimitiveSerializer<DurableProcessPublishAnnouncementDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessPublishAnnouncementDto,
    _$DurableProcessPublishAnnouncementDto,
  ];

  @override
  final String wireName = r'DurableProcessPublishAnnouncementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessPublishAnnouncementDto object, {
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
    yield r'audience_ref';
    yield serializers.serialize(
      object.audienceRef,
      specifiedType: const FullType(
        DurableProcessPublishAnnouncementDtoAudienceRefEnum,
      ),
    );
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessPublishAnnouncementDto object, {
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
    required DurableProcessPublishAnnouncementDtoBuilder result,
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
        case r'audience_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessPublishAnnouncementDtoAudienceRefEnum,
                    ),
                  )
                  as DurableProcessPublishAnnouncementDtoAudienceRefEnum;
          result.audienceRef = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessPublishAnnouncementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessPublishAnnouncementDtoBuilder();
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

class DurableProcessPublishAnnouncementDtoAudienceRefEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'all')
  static const DurableProcessPublishAnnouncementDtoAudienceRefEnum all =
      _$durableProcessPublishAnnouncementDtoAudienceRefEnum_all;
  @BuiltValueEnumConst(wireName: r'students')
  static const DurableProcessPublishAnnouncementDtoAudienceRefEnum students =
      _$durableProcessPublishAnnouncementDtoAudienceRefEnum_students;
  @BuiltValueEnumConst(wireName: r'parents')
  static const DurableProcessPublishAnnouncementDtoAudienceRefEnum parents =
      _$durableProcessPublishAnnouncementDtoAudienceRefEnum_parents;
  @BuiltValueEnumConst(wireName: r'teachers')
  static const DurableProcessPublishAnnouncementDtoAudienceRefEnum teachers =
      _$durableProcessPublishAnnouncementDtoAudienceRefEnum_teachers;
  @BuiltValueEnumConst(wireName: r'staff')
  static const DurableProcessPublishAnnouncementDtoAudienceRefEnum staff =
      _$durableProcessPublishAnnouncementDtoAudienceRefEnum_staff;
  @BuiltValueEnumConst(wireName: r'class')
  static const DurableProcessPublishAnnouncementDtoAudienceRefEnum class_ =
      _$durableProcessPublishAnnouncementDtoAudienceRefEnum_class_;

  static Serializer<DurableProcessPublishAnnouncementDtoAudienceRefEnum>
  get serializer =>
      _$durableProcessPublishAnnouncementDtoAudienceRefEnumSerializer;

  const DurableProcessPublishAnnouncementDtoAudienceRefEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessPublishAnnouncementDtoAudienceRefEnum>
  get values => _$durableProcessPublishAnnouncementDtoAudienceRefEnumValues;
  static DurableProcessPublishAnnouncementDtoAudienceRefEnum valueOf(
    String name,
  ) => _$durableProcessPublishAnnouncementDtoAudienceRefEnumValueOf(name);
}
