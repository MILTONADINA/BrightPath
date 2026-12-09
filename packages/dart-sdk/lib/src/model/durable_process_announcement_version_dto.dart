//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/durable_process_audience_materialization_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_announcement_version_dto.g.dart';

/// DurableProcessAnnouncementVersionDto
///
/// Properties:
/// * [announcementId]
/// * [version]
/// * [kind]
/// * [title]
/// * [content]
/// * [audienceRef]
/// * [classId]
/// * [effectiveAt]
/// * [expiresAt]
/// * [authorId]
/// * [audience]
/// * [replayed] - True when the intent was already committed
/// * [createdAt]
@BuiltValue()
abstract class DurableProcessAnnouncementVersionDto
    implements
        Built<
          DurableProcessAnnouncementVersionDto,
          DurableProcessAnnouncementVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'announcement_id')
  String get announcementId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'kind')
  DurableProcessAnnouncementVersionDtoKindEnum get kind;
  // enum kindEnum {  PUBLISH,  CORRECTION,  WITHDRAWAL,  REPUBLISH,  };

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'content')
  String get content;

  @BuiltValueField(wireName: r'audience_ref')
  DurableProcessAnnouncementVersionDtoAudienceRefEnum get audienceRef;
  // enum audienceRefEnum {  all,  students,  parents,  teachers,  staff,  class,  };

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  @BuiltValueField(wireName: r'author_id')
  String get authorId;

  @BuiltValueField(wireName: r'audience')
  DurableProcessAudienceMaterializationDto get audience;

  /// True when the intent was already committed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  DurableProcessAnnouncementVersionDto._();

  factory DurableProcessAnnouncementVersionDto([
    void updates(DurableProcessAnnouncementVersionDtoBuilder b),
  ]) = _$DurableProcessAnnouncementVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAnnouncementVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAnnouncementVersionDto> get serializer =>
      _$DurableProcessAnnouncementVersionDtoSerializer();
}

class _$DurableProcessAnnouncementVersionDtoSerializer
    implements PrimitiveSerializer<DurableProcessAnnouncementVersionDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAnnouncementVersionDto,
    _$DurableProcessAnnouncementVersionDto,
  ];

  @override
  final String wireName = r'DurableProcessAnnouncementVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAnnouncementVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'announcement_id';
    yield serializers.serialize(
      object.announcementId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        DurableProcessAnnouncementVersionDtoKindEnum,
      ),
    );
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
        DurableProcessAnnouncementVersionDtoAudienceRefEnum,
      ),
    );
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType.nullable(String),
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
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'author_id';
    yield serializers.serialize(
      object.authorId,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(DurableProcessAudienceMaterializationDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAnnouncementVersionDto object, {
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
    required DurableProcessAnnouncementVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'announcement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.announcementId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessAnnouncementVersionDtoKindEnum,
                    ),
                  )
                  as DurableProcessAnnouncementVersionDtoKindEnum;
          result.kind = valueDes;
          break;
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
                      DurableProcessAnnouncementVersionDtoAudienceRefEnum,
                    ),
                  )
                  as DurableProcessAnnouncementVersionDtoAudienceRefEnum;
          result.audienceRef = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        case r'author_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorId = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessAudienceMaterializationDto,
                    ),
                  )
                  as DurableProcessAudienceMaterializationDto;
          result.audience.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessAnnouncementVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAnnouncementVersionDtoBuilder();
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

class DurableProcessAnnouncementVersionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PUBLISH')
  static const DurableProcessAnnouncementVersionDtoKindEnum PUBLISH =
      _$durableProcessAnnouncementVersionDtoKindEnum_PUBLISH;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const DurableProcessAnnouncementVersionDtoKindEnum CORRECTION =
      _$durableProcessAnnouncementVersionDtoKindEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'WITHDRAWAL')
  static const DurableProcessAnnouncementVersionDtoKindEnum WITHDRAWAL =
      _$durableProcessAnnouncementVersionDtoKindEnum_WITHDRAWAL;
  @BuiltValueEnumConst(wireName: r'REPUBLISH')
  static const DurableProcessAnnouncementVersionDtoKindEnum REPUBLISH =
      _$durableProcessAnnouncementVersionDtoKindEnum_REPUBLISH;

  static Serializer<DurableProcessAnnouncementVersionDtoKindEnum>
  get serializer => _$durableProcessAnnouncementVersionDtoKindEnumSerializer;

  const DurableProcessAnnouncementVersionDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessAnnouncementVersionDtoKindEnum> get values =>
      _$durableProcessAnnouncementVersionDtoKindEnumValues;
  static DurableProcessAnnouncementVersionDtoKindEnum valueOf(String name) =>
      _$durableProcessAnnouncementVersionDtoKindEnumValueOf(name);
}

class DurableProcessAnnouncementVersionDtoAudienceRefEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'all')
  static const DurableProcessAnnouncementVersionDtoAudienceRefEnum all =
      _$durableProcessAnnouncementVersionDtoAudienceRefEnum_all;
  @BuiltValueEnumConst(wireName: r'students')
  static const DurableProcessAnnouncementVersionDtoAudienceRefEnum students =
      _$durableProcessAnnouncementVersionDtoAudienceRefEnum_students;
  @BuiltValueEnumConst(wireName: r'parents')
  static const DurableProcessAnnouncementVersionDtoAudienceRefEnum parents =
      _$durableProcessAnnouncementVersionDtoAudienceRefEnum_parents;
  @BuiltValueEnumConst(wireName: r'teachers')
  static const DurableProcessAnnouncementVersionDtoAudienceRefEnum teachers =
      _$durableProcessAnnouncementVersionDtoAudienceRefEnum_teachers;
  @BuiltValueEnumConst(wireName: r'staff')
  static const DurableProcessAnnouncementVersionDtoAudienceRefEnum staff =
      _$durableProcessAnnouncementVersionDtoAudienceRefEnum_staff;
  @BuiltValueEnumConst(wireName: r'class')
  static const DurableProcessAnnouncementVersionDtoAudienceRefEnum class_ =
      _$durableProcessAnnouncementVersionDtoAudienceRefEnum_class_;

  static Serializer<DurableProcessAnnouncementVersionDtoAudienceRefEnum>
  get serializer =>
      _$durableProcessAnnouncementVersionDtoAudienceRefEnumSerializer;

  const DurableProcessAnnouncementVersionDtoAudienceRefEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessAnnouncementVersionDtoAudienceRefEnum>
  get values => _$durableProcessAnnouncementVersionDtoAudienceRefEnumValues;
  static DurableProcessAnnouncementVersionDtoAudienceRefEnum valueOf(
    String name,
  ) => _$durableProcessAnnouncementVersionDtoAudienceRefEnumValueOf(name);
}
