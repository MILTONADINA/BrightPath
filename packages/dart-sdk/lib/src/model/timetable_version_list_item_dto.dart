//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_list_item_dto.g.dart';

/// TimetableVersionListItemDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [periodId]
/// * [versionNo] - Null while draft or validated
/// * [state]
/// * [publishedAt]
/// * [withdrawnAt]
/// * [supersedes] - The published version this one superseded
/// * [baseVersion] - Publication-pointer version this version was drafted against (stale-base check)
/// * [createdAt]
@BuiltValue()
abstract class TimetableVersionListItemDto
    implements
        Built<TimetableVersionListItemDto, TimetableVersionListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  /// Null while draft or validated
  @BuiltValueField(wireName: r'version_no')
  num? get versionNo;

  @BuiltValueField(wireName: r'state')
  TimetableVersionListItemDtoStateEnum get state;
  // enum stateEnum {  draft,  validated,  published,  superseded,  withdrawn,  };

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  /// The published version this one superseded
  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  /// Publication-pointer version this version was drafted against (stale-base check)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TimetableVersionListItemDto._();

  factory TimetableVersionListItemDto([
    void updates(TimetableVersionListItemDtoBuilder b),
  ]) = _$TimetableVersionListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionListItemDto> get serializer =>
      _$TimetableVersionListItemDtoSerializer();
}

class _$TimetableVersionListItemDtoSerializer
    implements PrimitiveSerializer<TimetableVersionListItemDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionListItemDto,
    _$TimetableVersionListItemDto,
  ];

  @override
  final String wireName = r'TimetableVersionListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionListItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield object.versionNo == null
        ? null
        : serializers.serialize(
            object.versionNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TimetableVersionListItemDtoStateEnum),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'withdrawn_at';
    yield object.withdrawnAt == null
        ? null
        : serializers.serialize(
            object.withdrawnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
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
    TimetableVersionListItemDto object, {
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
    required TimetableVersionListItemDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.versionNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionListItemDtoStateEnum,
                    ),
                  )
                  as TimetableVersionListItemDtoStateEnum;
          result.state = valueDes;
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
        case r'withdrawn_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedes = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
  TimetableVersionListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionListItemDtoBuilder();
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

class TimetableVersionListItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const TimetableVersionListItemDtoStateEnum draft =
      _$timetableVersionListItemDtoStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'validated')
  static const TimetableVersionListItemDtoStateEnum validated =
      _$timetableVersionListItemDtoStateEnum_validated;
  @BuiltValueEnumConst(wireName: r'published')
  static const TimetableVersionListItemDtoStateEnum published =
      _$timetableVersionListItemDtoStateEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TimetableVersionListItemDtoStateEnum superseded =
      _$timetableVersionListItemDtoStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const TimetableVersionListItemDtoStateEnum withdrawn =
      _$timetableVersionListItemDtoStateEnum_withdrawn;

  static Serializer<TimetableVersionListItemDtoStateEnum> get serializer =>
      _$timetableVersionListItemDtoStateEnumSerializer;

  const TimetableVersionListItemDtoStateEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionListItemDtoStateEnum> get values =>
      _$timetableVersionListItemDtoStateEnumValues;
  static TimetableVersionListItemDtoStateEnum valueOf(String name) =>
      _$timetableVersionListItemDtoStateEnumValueOf(name);
}
