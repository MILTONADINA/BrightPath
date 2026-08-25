//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'allocate_bed_dto.g.dart';

/// AllocateBedDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [roomId] - Room ID
/// * [bedNumber] - Bed number/label
/// * [startDate] - Start date of allocation
@BuiltValue()
abstract class AllocateBedDto
    implements Built<AllocateBedDto, AllocateBedDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Room ID
  @BuiltValueField(wireName: r'roomId')
  String get roomId;

  /// Bed number/label
  @BuiltValueField(wireName: r'bedNumber')
  String get bedNumber;

  /// Start date of allocation
  @BuiltValueField(wireName: r'startDate')
  String get startDate;

  AllocateBedDto._();

  factory AllocateBedDto([void updates(AllocateBedDtoBuilder b)]) =
      _$AllocateBedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AllocateBedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AllocateBedDto> get serializer =>
      _$AllocateBedDtoSerializer();
}

class _$AllocateBedDtoSerializer
    implements PrimitiveSerializer<AllocateBedDto> {
  @override
  final Iterable<Type> types = const [AllocateBedDto, _$AllocateBedDto];

  @override
  final String wireName = r'AllocateBedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AllocateBedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'roomId';
    yield serializers.serialize(
      object.roomId,
      specifiedType: const FullType(String),
    );
    yield r'bedNumber';
    yield serializers.serialize(
      object.bedNumber,
      specifiedType: const FullType(String),
    );
    yield r'startDate';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AllocateBedDto object, {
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
    required AllocateBedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'roomId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomId = valueDes;
          break;
        case r'bedNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.bedNumber = valueDes;
          break;
        case r'startDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AllocateBedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AllocateBedDtoBuilder();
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
