//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_boarding_allocation_dto.g.dart';

/// CreateBoardingAllocationDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [boardingHouseId] - Boarding house ID
/// * [roomNumber] - Room number label
/// * [academicYearId] - Academic year ID
@BuiltValue()
abstract class CreateBoardingAllocationDto
    implements
        Built<CreateBoardingAllocationDto, CreateBoardingAllocationDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Boarding house ID
  @BuiltValueField(wireName: r'boardingHouseId')
  String get boardingHouseId;

  /// Room number label
  @BuiltValueField(wireName: r'roomNumber')
  String? get roomNumber;

  /// Academic year ID
  @BuiltValueField(wireName: r'academicYearId')
  String? get academicYearId;

  CreateBoardingAllocationDto._();

  factory CreateBoardingAllocationDto([
    void updates(CreateBoardingAllocationDtoBuilder b),
  ]) = _$CreateBoardingAllocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateBoardingAllocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateBoardingAllocationDto> get serializer =>
      _$CreateBoardingAllocationDtoSerializer();
}

class _$CreateBoardingAllocationDtoSerializer
    implements PrimitiveSerializer<CreateBoardingAllocationDto> {
  @override
  final Iterable<Type> types = const [
    CreateBoardingAllocationDto,
    _$CreateBoardingAllocationDto,
  ];

  @override
  final String wireName = r'CreateBoardingAllocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateBoardingAllocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'boardingHouseId';
    yield serializers.serialize(
      object.boardingHouseId,
      specifiedType: const FullType(String),
    );
    if (object.roomNumber != null) {
      yield r'roomNumber';
      yield serializers.serialize(
        object.roomNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.academicYearId != null) {
      yield r'academicYearId';
      yield serializers.serialize(
        object.academicYearId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateBoardingAllocationDto object, {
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
    required CreateBoardingAllocationDtoBuilder result,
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
        case r'boardingHouseId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.boardingHouseId = valueDes;
          break;
        case r'roomNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomNumber = valueDes;
          break;
        case r'academicYearId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateBoardingAllocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateBoardingAllocationDtoBuilder();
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
