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
/// * [currentEmail] - Current email
/// * [currentPhone] - Current phone
/// * [graduationYear] - Graduation year
/// * [isContactable] - Whether alumnus is contactable
@BuiltValue()
abstract class UpdateAlumniDto
    implements Built<UpdateAlumniDto, UpdateAlumniDtoBuilder> {
  /// Current email
  @BuiltValueField(wireName: r'current_email')
  String? get currentEmail;

  /// Current phone
  @BuiltValueField(wireName: r'current_phone')
  String? get currentPhone;

  /// Graduation year
  @BuiltValueField(wireName: r'graduation_year')
  num? get graduationYear;

  /// Whether alumnus is contactable
  @BuiltValueField(wireName: r'is_contactable')
  bool? get isContactable;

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
    if (object.currentEmail != null) {
      yield r'current_email';
      yield serializers.serialize(
        object.currentEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.currentPhone != null) {
      yield r'current_phone';
      yield serializers.serialize(
        object.currentPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.graduationYear != null) {
      yield r'graduation_year';
      yield serializers.serialize(
        object.graduationYear,
        specifiedType: const FullType(num),
      );
    }
    if (object.isContactable != null) {
      yield r'is_contactable';
      yield serializers.serialize(
        object.isContactable,
        specifiedType: const FullType(bool),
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
        case r'current_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentEmail = valueDes;
          break;
        case r'current_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentPhone = valueDes;
          break;
        case r'graduation_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graduationYear = valueDes;
          break;
        case r'is_contactable':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isContactable = valueDes;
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
