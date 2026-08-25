//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/grading_system_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'setup_grading_systems_dto.g.dart';

/// SetupGradingSystemsDto
///
/// Properties:
/// * [gradingSystems] - Array of grading systems to configure (max 50)
@BuiltValue()
abstract class SetupGradingSystemsDto
    implements Built<SetupGradingSystemsDto, SetupGradingSystemsDtoBuilder> {
  /// Array of grading systems to configure (max 50)
  @BuiltValueField(wireName: r'grading_systems')
  BuiltList<GradingSystemDto> get gradingSystems;

  SetupGradingSystemsDto._();

  factory SetupGradingSystemsDto([
    void updates(SetupGradingSystemsDtoBuilder b),
  ]) = _$SetupGradingSystemsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetupGradingSystemsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetupGradingSystemsDto> get serializer =>
      _$SetupGradingSystemsDtoSerializer();
}

class _$SetupGradingSystemsDtoSerializer
    implements PrimitiveSerializer<SetupGradingSystemsDto> {
  @override
  final Iterable<Type> types = const [
    SetupGradingSystemsDto,
    _$SetupGradingSystemsDto,
  ];

  @override
  final String wireName = r'SetupGradingSystemsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetupGradingSystemsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grading_systems';
    yield serializers.serialize(
      object.gradingSystems,
      specifiedType: const FullType(BuiltList, [FullType(GradingSystemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SetupGradingSystemsDto object, {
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
    required SetupGradingSystemsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grading_systems':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(GradingSystemDto),
                    ]),
                  )
                  as BuiltList<GradingSystemDto>;
          result.gradingSystems.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetupGradingSystemsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetupGradingSystemsDtoBuilder();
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
