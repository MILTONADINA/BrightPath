//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_current_version_dto.g.dart';

/// TimetableVersionCurrentVersionDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [state]
/// * [periodId]
/// * [schoolTimezone]
@BuiltValue()
abstract class TimetableVersionCurrentVersionDto
    implements
        Built<
          TimetableVersionCurrentVersionDto,
          TimetableVersionCurrentVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num? get versionNo;

  @BuiltValueField(wireName: r'state')
  TimetableVersionCurrentVersionDtoStateEnum get state;
  // enum stateEnum {  published,  };

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'school_timezone')
  String get schoolTimezone;

  TimetableVersionCurrentVersionDto._();

  factory TimetableVersionCurrentVersionDto([
    void updates(TimetableVersionCurrentVersionDtoBuilder b),
  ]) = _$TimetableVersionCurrentVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionCurrentVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionCurrentVersionDto> get serializer =>
      _$TimetableVersionCurrentVersionDtoSerializer();
}

class _$TimetableVersionCurrentVersionDtoSerializer
    implements PrimitiveSerializer<TimetableVersionCurrentVersionDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionCurrentVersionDto,
    _$TimetableVersionCurrentVersionDto,
  ];

  @override
  final String wireName = r'TimetableVersionCurrentVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionCurrentVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(TimetableVersionCurrentVersionDtoStateEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionCurrentVersionDto object, {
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
    required TimetableVersionCurrentVersionDtoBuilder result,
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
                      TimetableVersionCurrentVersionDtoStateEnum,
                    ),
                  )
                  as TimetableVersionCurrentVersionDtoStateEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionCurrentVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionCurrentVersionDtoBuilder();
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

class TimetableVersionCurrentVersionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const TimetableVersionCurrentVersionDtoStateEnum published =
      _$timetableVersionCurrentVersionDtoStateEnum_published;

  static Serializer<TimetableVersionCurrentVersionDtoStateEnum>
  get serializer => _$timetableVersionCurrentVersionDtoStateEnumSerializer;

  const TimetableVersionCurrentVersionDtoStateEnum._(String name) : super(name);

  static BuiltSet<TimetableVersionCurrentVersionDtoStateEnum> get values =>
      _$timetableVersionCurrentVersionDtoStateEnumValues;
  static TimetableVersionCurrentVersionDtoStateEnum valueOf(String name) =>
      _$timetableVersionCurrentVersionDtoStateEnumValueOf(name);
}
