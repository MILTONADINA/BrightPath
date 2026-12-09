//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_application_completeness_dto.g.dart';

/// RecruitmentApplicationCompletenessDto
///
/// Properties:
/// * [applicationId]
/// * [version]
/// * [policyVersionNo]
/// * [requiredFields]
/// * [missing]
/// * [complete]
@BuiltValue()
abstract class RecruitmentApplicationCompletenessDto
    implements
        Built<
          RecruitmentApplicationCompletenessDto,
          RecruitmentApplicationCompletenessDtoBuilder
        > {
  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'policy_version_no')
  num get policyVersionNo;

  @BuiltValueField(wireName: r'required_fields')
  BuiltList<String> get requiredFields;

  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  RecruitmentApplicationCompletenessDto._();

  factory RecruitmentApplicationCompletenessDto([
    void updates(RecruitmentApplicationCompletenessDtoBuilder b),
  ]) = _$RecruitmentApplicationCompletenessDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentApplicationCompletenessDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentApplicationCompletenessDto> get serializer =>
      _$RecruitmentApplicationCompletenessDtoSerializer();
}

class _$RecruitmentApplicationCompletenessDtoSerializer
    implements PrimitiveSerializer<RecruitmentApplicationCompletenessDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentApplicationCompletenessDto,
    _$RecruitmentApplicationCompletenessDto,
  ];

  @override
  final String wireName = r'RecruitmentApplicationCompletenessDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentApplicationCompletenessDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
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
    RecruitmentApplicationCompletenessDto object, {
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
    required RecruitmentApplicationCompletenessDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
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
  RecruitmentApplicationCompletenessDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentApplicationCompletenessDtoBuilder();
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
