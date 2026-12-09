//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_published_view_dto.g.dart';

/// TimetableVersionPublishedViewDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [state]
/// * [periodId]
/// * [schoolTimezone]
/// * [provenance]
@BuiltValue()
abstract class TimetableVersionPublishedViewDto
    implements
        Built<
          TimetableVersionPublishedViewDto,
          TimetableVersionPublishedViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'state')
  TimetableVersionPublishedViewDtoStateEnum get state;
  // enum stateEnum {  published,  superseded,  withdrawn,  };

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'school_timezone')
  String get schoolTimezone;

  @BuiltValueField(wireName: r'provenance')
  JsonObject get provenance;

  TimetableVersionPublishedViewDto._();

  factory TimetableVersionPublishedViewDto([
    void updates(TimetableVersionPublishedViewDtoBuilder b),
  ]) = _$TimetableVersionPublishedViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionPublishedViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionPublishedViewDto> get serializer =>
      _$TimetableVersionPublishedViewDtoSerializer();
}

class _$TimetableVersionPublishedViewDtoSerializer
    implements PrimitiveSerializer<TimetableVersionPublishedViewDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionPublishedViewDto,
    _$TimetableVersionPublishedViewDto,
  ];

  @override
  final String wireName = r'TimetableVersionPublishedViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionPublishedViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TimetableVersionPublishedViewDtoStateEnum),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'school_timezone';
    yield serializers.serialize(
      object.schoolTimezone,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionPublishedViewDto object, {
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
    required TimetableVersionPublishedViewDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionPublishedViewDtoStateEnum,
                    ),
                  )
                  as TimetableVersionPublishedViewDtoStateEnum;
          result.state = valueDes;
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
        case r'school_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolTimezone = valueDes;
          break;
        case r'provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.provenance = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionPublishedViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionPublishedViewDtoBuilder();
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

class TimetableVersionPublishedViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const TimetableVersionPublishedViewDtoStateEnum published =
      _$timetableVersionPublishedViewDtoStateEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TimetableVersionPublishedViewDtoStateEnum superseded =
      _$timetableVersionPublishedViewDtoStateEnum_superseded;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const TimetableVersionPublishedViewDtoStateEnum withdrawn =
      _$timetableVersionPublishedViewDtoStateEnum_withdrawn;

  static Serializer<TimetableVersionPublishedViewDtoStateEnum> get serializer =>
      _$timetableVersionPublishedViewDtoStateEnumSerializer;

  const TimetableVersionPublishedViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionPublishedViewDtoStateEnum> get values =>
      _$timetableVersionPublishedViewDtoStateEnumValues;
  static TimetableVersionPublishedViewDtoStateEnum valueOf(String name) =>
      _$timetableVersionPublishedViewDtoStateEnumValueOf(name);
}
