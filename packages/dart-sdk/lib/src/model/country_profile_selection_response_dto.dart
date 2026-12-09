//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/country_profile_summary_dto.dart';
import 'package:brightpath_api/src/model/country_profile_selection_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_selection_response_dto.g.dart';

/// CountryProfileSelectionResponseDto
///
/// Properties:
/// * [selection]
/// * [profile]
@BuiltValue()
abstract class CountryProfileSelectionResponseDto
    implements
        Built<
          CountryProfileSelectionResponseDto,
          CountryProfileSelectionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'selection')
  CountryProfileSelectionDto? get selection;

  @BuiltValueField(wireName: r'profile')
  CountryProfileSummaryDto? get profile;

  CountryProfileSelectionResponseDto._();

  factory CountryProfileSelectionResponseDto([
    void updates(CountryProfileSelectionResponseDtoBuilder b),
  ]) = _$CountryProfileSelectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfileSelectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfileSelectionResponseDto> get serializer =>
      _$CountryProfileSelectionResponseDtoSerializer();
}

class _$CountryProfileSelectionResponseDtoSerializer
    implements PrimitiveSerializer<CountryProfileSelectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfileSelectionResponseDto,
    _$CountryProfileSelectionResponseDto,
  ];

  @override
  final String wireName = r'CountryProfileSelectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfileSelectionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'selection';
    yield object.selection == null
        ? null
        : serializers.serialize(
            object.selection,
            specifiedType: const FullType.nullable(CountryProfileSelectionDto),
          );
    yield r'profile';
    yield object.profile == null
        ? null
        : serializers.serialize(
            object.profile,
            specifiedType: const FullType.nullable(CountryProfileSummaryDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CountryProfileSelectionResponseDto object, {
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
    required CountryProfileSelectionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'selection':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CountryProfileSelectionDto,
                    ),
                  )
                  as CountryProfileSelectionDto?;
          if (valueDes == null) continue;
          result.selection.replace(valueDes);
          break;
        case r'profile':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CountryProfileSummaryDto,
                    ),
                  )
                  as CountryProfileSummaryDto?;
          if (valueDes == null) continue;
          result.profile.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CountryProfileSelectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfileSelectionResponseDtoBuilder();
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
