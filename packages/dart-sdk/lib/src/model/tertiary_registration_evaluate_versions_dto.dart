//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_evaluate_versions_dto.g.dart';

/// TertiaryRegistrationEvaluateVersionsDto
///
/// Properties:
/// * [catalogue]
/// * [achievement]
/// * [timetable]
@BuiltValue()
abstract class TertiaryRegistrationEvaluateVersionsDto
    implements
        Built<
          TertiaryRegistrationEvaluateVersionsDto,
          TertiaryRegistrationEvaluateVersionsDtoBuilder
        > {
  @BuiltValueField(wireName: r'catalogue')
  num get catalogue;

  @BuiltValueField(wireName: r'achievement')
  num get achievement;

  @BuiltValueField(wireName: r'timetable')
  num get timetable;

  TertiaryRegistrationEvaluateVersionsDto._();

  factory TertiaryRegistrationEvaluateVersionsDto([
    void updates(TertiaryRegistrationEvaluateVersionsDtoBuilder b),
  ]) = _$TertiaryRegistrationEvaluateVersionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationEvaluateVersionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationEvaluateVersionsDto> get serializer =>
      _$TertiaryRegistrationEvaluateVersionsDtoSerializer();
}

class _$TertiaryRegistrationEvaluateVersionsDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationEvaluateVersionsDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationEvaluateVersionsDto,
    _$TertiaryRegistrationEvaluateVersionsDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationEvaluateVersionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationEvaluateVersionsDto object, {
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
    TertiaryRegistrationEvaluateVersionsDto object, {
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
    required TertiaryRegistrationEvaluateVersionsDtoBuilder result,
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
  TertiaryRegistrationEvaluateVersionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationEvaluateVersionsDtoBuilder();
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
