//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_ceremony_dto.g.dart';

/// TertiaryGraduationCeremonyDto
///
/// Properties:
/// * [id]
/// * [ceremonyKey]
/// * [versionNo]
/// * [title]
/// * [audience]
/// * [capacity]
/// * [reservedCount]
/// * [intervalStart]
/// * [intervalEnd] - Exclusive end (half-open interval)
/// * [status]
@BuiltValue()
abstract class TertiaryGraduationCeremonyDto
    implements
        Built<
          TertiaryGraduationCeremonyDto,
          TertiaryGraduationCeremonyDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'ceremony_key')
  String get ceremonyKey;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'audience')
  String get audience;

  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'reserved_count')
  num get reservedCount;

  @BuiltValueField(wireName: r'interval_start')
  DateTime get intervalStart;

  /// Exclusive end (half-open interval)
  @BuiltValueField(wireName: r'interval_end')
  DateTime get intervalEnd;

  @BuiltValueField(wireName: r'status')
  TertiaryGraduationCeremonyDtoStatusEnum get status;
  // enum statusEnum {  published,  superseded,  };

  TertiaryGraduationCeremonyDto._();

  factory TertiaryGraduationCeremonyDto([
    void updates(TertiaryGraduationCeremonyDtoBuilder b),
  ]) = _$TertiaryGraduationCeremonyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationCeremonyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationCeremonyDto> get serializer =>
      _$TertiaryGraduationCeremonyDtoSerializer();
}

class _$TertiaryGraduationCeremonyDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationCeremonyDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationCeremonyDto,
    _$TertiaryGraduationCeremonyDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationCeremonyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationCeremonyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'ceremony_key';
    yield serializers.serialize(
      object.ceremonyKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'audience';
    yield serializers.serialize(
      object.audience,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'reserved_count';
    yield serializers.serialize(
      object.reservedCount,
      specifiedType: const FullType(num),
    );
    yield r'interval_start';
    yield serializers.serialize(
      object.intervalStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'interval_end';
    yield serializers.serialize(
      object.intervalEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryGraduationCeremonyDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationCeremonyDto object, {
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
    required TertiaryGraduationCeremonyDtoBuilder result,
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
        case r'ceremony_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyKey = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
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
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.audience = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.capacity = valueDes;
          break;
        case r'reserved_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reservedCount = valueDes;
          break;
        case r'interval_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.intervalStart = valueDes;
          break;
        case r'interval_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.intervalEnd = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryGraduationCeremonyDtoStatusEnum,
                    ),
                  )
                  as TertiaryGraduationCeremonyDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationCeremonyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationCeremonyDtoBuilder();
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

class TertiaryGraduationCeremonyDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const TertiaryGraduationCeremonyDtoStatusEnum published =
      _$tertiaryGraduationCeremonyDtoStatusEnum_published;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TertiaryGraduationCeremonyDtoStatusEnum superseded =
      _$tertiaryGraduationCeremonyDtoStatusEnum_superseded;

  static Serializer<TertiaryGraduationCeremonyDtoStatusEnum> get serializer =>
      _$tertiaryGraduationCeremonyDtoStatusEnumSerializer;

  const TertiaryGraduationCeremonyDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryGraduationCeremonyDtoStatusEnum> get values =>
      _$tertiaryGraduationCeremonyDtoStatusEnumValues;
  static TertiaryGraduationCeremonyDtoStatusEnum valueOf(String name) =>
      _$tertiaryGraduationCeremonyDtoStatusEnumValueOf(name);
}
