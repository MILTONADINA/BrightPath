//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auto_enroll_core_dto.g.dart';

/// AutoEnrollCoreDto
///
/// Properties:
/// * [classId] - Student's class id
@BuiltValue()
abstract class AutoEnrollCoreDto
    implements Built<AutoEnrollCoreDto, AutoEnrollCoreDtoBuilder> {
  /// Student's class id
  @BuiltValueField(wireName: r'classId')
  String? get classId;

  AutoEnrollCoreDto._();

  factory AutoEnrollCoreDto([void updates(AutoEnrollCoreDtoBuilder b)]) =
      _$AutoEnrollCoreDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AutoEnrollCoreDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AutoEnrollCoreDto> get serializer =>
      _$AutoEnrollCoreDtoSerializer();
}

class _$AutoEnrollCoreDtoSerializer
    implements PrimitiveSerializer<AutoEnrollCoreDto> {
  @override
  final Iterable<Type> types = const [AutoEnrollCoreDto, _$AutoEnrollCoreDto];

  @override
  final String wireName = r'AutoEnrollCoreDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AutoEnrollCoreDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.classId != null) {
      yield r'classId';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AutoEnrollCoreDto object, {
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
    required AutoEnrollCoreDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'classId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AutoEnrollCoreDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AutoEnrollCoreDtoBuilder();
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
