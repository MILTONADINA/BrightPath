//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_media_version_response_dto.g.dart';

/// AlumniEventOpsMediaVersionResponseDto
///
/// Properties:
/// * [id]
/// * [eventId]
/// * [version]
/// * [fields]
/// * [audience]
/// * [state]
/// * [subjectCount] - Identifiable subjects recorded on the version
/// * [publishedAt]
@BuiltValue()
abstract class AlumniEventOpsMediaVersionResponseDto
    implements
        Built<
          AlumniEventOpsMediaVersionResponseDto,
          AlumniEventOpsMediaVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'fields')
  BuiltList<String> get fields;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'state')
  AlumniEventOpsMediaVersionResponseDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  PUBLISHED,  };

  /// Identifiable subjects recorded on the version
  @BuiltValueField(wireName: r'subject_count')
  num get subjectCount;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  AlumniEventOpsMediaVersionResponseDto._();

  factory AlumniEventOpsMediaVersionResponseDto([
    void updates(AlumniEventOpsMediaVersionResponseDtoBuilder b),
  ]) = _$AlumniEventOpsMediaVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsMediaVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsMediaVersionResponseDto> get serializer =>
      _$AlumniEventOpsMediaVersionResponseDtoSerializer();
}

class _$AlumniEventOpsMediaVersionResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsMediaVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsMediaVersionResponseDto,
    _$AlumniEventOpsMediaVersionResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsMediaVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsMediaVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'fields';
    yield serializers.serialize(
      object.fields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniEventOpsMediaVersionResponseDtoStateEnum,
      ),
    );
    yield r'subject_count';
    yield serializers.serialize(
      object.subjectCount,
      specifiedType: const FullType(num),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsMediaVersionResponseDto object, {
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
    required AlumniEventOpsMediaVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.fields.replace(valueDes);
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniEventOpsMediaVersionResponseDtoStateEnum,
                    ),
                  )
                  as AlumniEventOpsMediaVersionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'subject_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.subjectCount = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsMediaVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsMediaVersionResponseDtoBuilder();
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

class AlumniEventOpsMediaVersionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const AlumniEventOpsMediaVersionResponseDtoStateEnum DRAFT =
      _$alumniEventOpsMediaVersionResponseDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const AlumniEventOpsMediaVersionResponseDtoStateEnum PUBLISHED =
      _$alumniEventOpsMediaVersionResponseDtoStateEnum_PUBLISHED;

  static Serializer<AlumniEventOpsMediaVersionResponseDtoStateEnum>
  get serializer => _$alumniEventOpsMediaVersionResponseDtoStateEnumSerializer;

  const AlumniEventOpsMediaVersionResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventOpsMediaVersionResponseDtoStateEnum> get values =>
      _$alumniEventOpsMediaVersionResponseDtoStateEnumValues;
  static AlumniEventOpsMediaVersionResponseDtoStateEnum valueOf(String name) =>
      _$alumniEventOpsMediaVersionResponseDtoStateEnumValueOf(name);
}
