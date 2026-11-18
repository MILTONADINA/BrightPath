//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'validated_versions_dto.g.dart';

/// ValidatedVersionsDto
///
/// Properties:
/// * [catalogue] - Latest catalogue publication version read
/// * [achievement] - Number of the learner's achievement versions read
/// * [timetable] - Number of published offering slots read for the learner term
@BuiltValue()
abstract class ValidatedVersionsDto
    implements Built<ValidatedVersionsDto, ValidatedVersionsDtoBuilder> {
  /// Latest catalogue publication version read
  @BuiltValueField(wireName: r'catalogue')
  num get catalogue;

  /// Number of the learner's achievement versions read
  @BuiltValueField(wireName: r'achievement')
  num get achievement;

  /// Number of published offering slots read for the learner term
  @BuiltValueField(wireName: r'timetable')
  num get timetable;

  ValidatedVersionsDto._();

  factory ValidatedVersionsDto([void updates(ValidatedVersionsDtoBuilder b)]) =
      _$ValidatedVersionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ValidatedVersionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ValidatedVersionsDto> get serializer =>
      _$ValidatedVersionsDtoSerializer();
}

class _$ValidatedVersionsDtoSerializer
    implements PrimitiveSerializer<ValidatedVersionsDto> {
  @override
  final Iterable<Type> types = const [
    ValidatedVersionsDto,
    _$ValidatedVersionsDto,
  ];

  @override
  final String wireName = r'ValidatedVersionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ValidatedVersionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'catalogue';
    yield serializers.serialize(
      object.catalogue,
      specifiedType: const FullType(num),
    );
    yield r'achievement';
    yield serializers.serialize(
      object.achievement,
      specifiedType: const FullType(num),
    );
    yield r'timetable';
    yield serializers.serialize(
      object.timetable,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ValidatedVersionsDto object, {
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
    required ValidatedVersionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'catalogue':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.catalogue = valueDes;
          break;
        case r'achievement':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.achievement = valueDes;
          break;
        case r'timetable':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.timetable = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ValidatedVersionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ValidatedVersionsDtoBuilder();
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
