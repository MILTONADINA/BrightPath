//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_alumni_dto.g.dart';

/// UpdateAlumniDto
///
/// Properties:
/// * [graduationYear] - Refused with ALUMNI.AWARD.AUTHORITY_ONLY: graduation comes from the academic authority
/// * [degreeObtained] - Refused with ALUMNI.AWARD.AUTHORITY_ONLY: award labels come from the academic authority
@BuiltValue()
abstract class UpdateAlumniDto
    implements Built<UpdateAlumniDto, UpdateAlumniDtoBuilder> {
  /// Refused with ALUMNI.AWARD.AUTHORITY_ONLY: graduation comes from the academic authority
  @Deprecated('graduationYear has been deprecated')
  @BuiltValueField(wireName: r'graduation_year')
  num? get graduationYear;

  /// Refused with ALUMNI.AWARD.AUTHORITY_ONLY: award labels come from the academic authority
  @Deprecated('degreeObtained has been deprecated')
  @BuiltValueField(wireName: r'degree_obtained')
  String? get degreeObtained;

  UpdateAlumniDto._();

  factory UpdateAlumniDto([void updates(UpdateAlumniDtoBuilder b)]) =
      _$UpdateAlumniDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAlumniDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAlumniDto> get serializer =>
      _$UpdateAlumniDtoSerializer();
}

class _$UpdateAlumniDtoSerializer
    implements PrimitiveSerializer<UpdateAlumniDto> {
  @override
  final Iterable<Type> types = const [UpdateAlumniDto, _$UpdateAlumniDto];

  @override
  final String wireName = r'UpdateAlumniDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAlumniDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.graduationYear != null) {
      yield r'graduation_year';
      yield serializers.serialize(
        object.graduationYear,
        specifiedType: const FullType(num),
      );
    }
    if (object.degreeObtained != null) {
      yield r'degree_obtained';
      yield serializers.serialize(
        object.degreeObtained,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAlumniDto object, {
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
    required UpdateAlumniDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'graduation_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graduationYear = valueDes;
          break;
        case r'degree_obtained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.degreeObtained = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAlumniDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAlumniDtoBuilder();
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
