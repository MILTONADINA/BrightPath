//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_session_version_dto.g.dart';

/// TertiaryAttendanceSessionVersionDto
///
/// Properties:
/// * [sessionId]
/// * [version]
/// * [state]
/// * [supersedesVersion]
/// * [changedBy]
/// * [reason]
/// * [changedAt]
/// * [retainedVersions] - Versions retained in the append-only history
@BuiltValue()
abstract class TertiaryAttendanceSessionVersionDto
    implements
        Built<
          TertiaryAttendanceSessionVersionDto,
          TertiaryAttendanceSessionVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'session_id')
  String get sessionId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  TertiaryAttendanceSessionVersionDtoStateEnum get state;
  // enum stateEnum {  draft,  published,  completed,  cancelled,  corrected,  };

  @BuiltValueField(wireName: r'supersedes_version')
  num? get supersedesVersion;

  @BuiltValueField(wireName: r'changed_by')
  String get changedBy;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'changed_at')
  DateTime get changedAt;

  /// Versions retained in the append-only history
  @BuiltValueField(wireName: r'retained_versions')
  num get retainedVersions;

  TertiaryAttendanceSessionVersionDto._();

  factory TertiaryAttendanceSessionVersionDto([
    void updates(TertiaryAttendanceSessionVersionDtoBuilder b),
  ]) = _$TertiaryAttendanceSessionVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceSessionVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceSessionVersionDto> get serializer =>
      _$TertiaryAttendanceSessionVersionDtoSerializer();
}

class _$TertiaryAttendanceSessionVersionDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceSessionVersionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceSessionVersionDto,
    _$TertiaryAttendanceSessionVersionDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceSessionVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceSessionVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'session_id';
    yield serializers.serialize(
      object.sessionId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        TertiaryAttendanceSessionVersionDtoStateEnum,
      ),
    );
    yield r'supersedes_version';
    yield object.supersedesVersion == null
        ? null
        : serializers.serialize(
            object.supersedesVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'changed_by';
    yield serializers.serialize(
      object.changedBy,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'changed_at';
    yield serializers.serialize(
      object.changedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'retained_versions';
    yield serializers.serialize(
      object.retainedVersions,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceSessionVersionDto object, {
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
    required TertiaryAttendanceSessionVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceSessionVersionDtoStateEnum,
                    ),
                  )
                  as TertiaryAttendanceSessionVersionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'supersedes_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersedesVersion = valueDes;
          break;
        case r'changed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.changedBy = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'changed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.changedAt = valueDes;
          break;
        case r'retained_versions':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.retainedVersions = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceSessionVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceSessionVersionDtoBuilder();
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

class TertiaryAttendanceSessionVersionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const TertiaryAttendanceSessionVersionDtoStateEnum draft =
      _$tertiaryAttendanceSessionVersionDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const TertiaryAttendanceSessionVersionDtoStateEnum published =
      _$tertiaryAttendanceSessionVersionDtoStateEnum_published;
  @BuiltValueEnumConst(wireName: r'completed')
  static const TertiaryAttendanceSessionVersionDtoStateEnum completed =
      _$tertiaryAttendanceSessionVersionDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const TertiaryAttendanceSessionVersionDtoStateEnum cancelled =
      _$tertiaryAttendanceSessionVersionDtoStateEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'corrected')
  static const TertiaryAttendanceSessionVersionDtoStateEnum corrected =
      _$tertiaryAttendanceSessionVersionDtoStateEnum_corrected;

  static Serializer<TertiaryAttendanceSessionVersionDtoStateEnum>
  get serializer => _$tertiaryAttendanceSessionVersionDtoStateEnumSerializer;

  const TertiaryAttendanceSessionVersionDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceSessionVersionDtoStateEnum> get values =>
      _$tertiaryAttendanceSessionVersionDtoStateEnumValues;
  static TertiaryAttendanceSessionVersionDtoStateEnum valueOf(String name) =>
      _$tertiaryAttendanceSessionVersionDtoStateEnumValueOf(name);
}
