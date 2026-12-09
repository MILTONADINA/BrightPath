//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_application_inbox_completeness_dto.g.dart';

/// RecruitmentApplicationInboxCompletenessDto
///
/// Properties:
/// * [policyVersionNo]
/// * [requiredFields]
/// * [missing]
/// * [complete] - True when no required field is missing.
@BuiltValue()
abstract class RecruitmentApplicationInboxCompletenessDto
    implements
        Built<
          RecruitmentApplicationInboxCompletenessDto,
          RecruitmentApplicationInboxCompletenessDtoBuilder
        > {
  @BuiltValueField(wireName: r'policy_version_no')
  num get policyVersionNo;

  @BuiltValueField(wireName: r'required_fields')
  BuiltList<String> get requiredFields;

  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  /// True when no required field is missing.
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  RecruitmentApplicationInboxCompletenessDto._();

  factory RecruitmentApplicationInboxCompletenessDto([
    void updates(RecruitmentApplicationInboxCompletenessDtoBuilder b),
  ]) = _$RecruitmentApplicationInboxCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentApplicationInboxCompletenessDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentApplicationInboxCompletenessDto>
  get serializer => _$RecruitmentApplicationInboxCompletenessDtoSerializer();
}

class _$RecruitmentApplicationInboxCompletenessDtoSerializer
    implements PrimitiveSerializer<RecruitmentApplicationInboxCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentApplicationInboxCompletenessDto,
    _$RecruitmentApplicationInboxCompletenessDto,
  ];

  @override
  final String wireName = r'RecruitmentApplicationInboxCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentApplicationInboxCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'policy_version_no';
    yield serializers.serialize(
      object.policyVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'required_fields';
    yield serializers.serialize(
      object.requiredFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentApplicationInboxCompletenessDto object, {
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
    required RecruitmentApplicationInboxCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'policy_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.policyVersionNo = valueDes;
          break;
        case r'required_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.requiredFields.replace(valueDes);
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentApplicationInboxCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentApplicationInboxCompletenessDtoBuilder();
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
